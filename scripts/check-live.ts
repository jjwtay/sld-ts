/**
 * Reads styles from public servers, and fails when something in them is not read, is not the same after
 * writing it, or gives other colors for features or rasters than the map images of the server have.
 *
 * It is not a part of `npm run check`, so that a server being down never blocks a change. Run it with
 * `npm run check:live`, which builds the packages first.
 */
import process from "node:process";
import { isDeepStrictEqual } from "node:util";

import { buildSld, parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

import { type ColorLayer, type ColorResult, compareColors } from "./check-live/colors.ts";
import { compareRaster, type RasterLayer } from "./check-live/rasters.ts";
import { ask } from "./check-live/request.ts";

type Version = "1.0.0" | "1.1.0";
type Layer = readonly [server: string, layer: string, version: Version];

/** Servers of different kinds: GeoServer, MapServer and others. */
const LAYERS: readonly Layer[] = [
  ["https://maps.dwd.de/geoserver/dwd/wms", "Icon-eu_reg00625_fd_sl_QFF", "1.0.0"],
  ["https://ows.emodnet-bathymetry.eu/wms", "emodnet:download_tiles", "1.0.0"],
  [
    "https://nowcoast.noaa.gov/geoserver/ows",
    "weather_radar:alaska_base_reflectivity_mosaic",
    "1.0.0",
  ],
  ["https://geo.vliz.be/geoserver/wms", "HistorischeKaarten:P05e_2008_187a", "1.0.0"],
  ["https://geo.weather.gc.ca/geomet", "Thunderstorm-Outlook_Atlantic", "1.0.0"],
  ["https://geo.weather.gc.ca/geomet", "Thunderstorm-Outlook_Atlantic", "1.1.0"],
  ["https://demo.mapserver.org/cgi-bin/wms", "continents", "1.1.0"],
];

async function styleOf([server, layer, version]: Layer): Promise<string> {
  const answer = await ask(server, {
    service: "WMS",
    // MapServer gives SLD 1.1.0 only with this version of WMS.
    version: version === "1.1.0" ? "1.3.0" : "1.1.1",
    request: "GetStyles",
    layers: layer,
    sld_version: version,
  });
  return answer.toString("utf8");
}

/** What the features of EMODnet have that no later release replaces. */
const LAST_RELEASE = ["date_end", "2099-12-30Z"] as const;

/** Layers with features to compare with their map images. Their styles choose colors with many rules. */
const COLOR_LAYERS: readonly ColorLayer[] = [
  { server: "https://maps.dwd.de/geoserver/dwd", layer: "dwd:Warnungen_Gemeinden_vereinigt" },
  {
    server: "https://ows.emodnet-bathymetry.eu",
    layer: "emodnet:quality_index",
    area: [4, 53, 5, 54],
    shown: LAST_RELEASE,
  },
  {
    server: "https://ows.emodnet-bathymetry.eu",
    layer: "emodnet:source_references",
    area: [4, 53, 4.5, 53.5],
    shown: LAST_RELEASE,
  },
];

/** Rasters to compare with their map images: one for each kind of colors. */
const RASTER_LAYERS: readonly RasterLayer[] = [
  {
    server: "https://ows.emodnet-bathymetry.eu/wms",
    layer: "emodnet:mean",
    area: [0, 56, 3, 59],
    band: "Depth",
  },
  {
    server: "https://nowcoast.noaa.gov/geoserver/ows",
    layer: "geopotential:grav2022",
    area: [-90.5, 34.5, -90, 35],
    band: "Band1",
  },
  {
    server: "https://maps.dwd.de/geoserver/dwd/wms",
    layer: "dwd:BRD_1km_winddaten_80m",
    area: [9.9, 50.9, 10.1, 51.1],
    band: "BRD_1km_winddaten_80m",
  },
  {
    server: "https://data.apps.fao.org/map/gsrv/gsrv1/geonetwork/wms",
    layer: "soiltext_3832",
    area: [19, 4, 21, 6],
    band: "GRAY_INDEX",
  },
];

/** What is wrong with the style of `layer`. */
async function problemsOf(layer: Layer): Promise<readonly string[]> {
  const problems: string[] = [];
  const sld = parseSld(await styleOf(layer), saxAdapter, {
    onReport: ({ path, message }) => problems.push(`${path}: ${message}`),
  });
  if (sld.version !== layer[2]) {
    problems.push(`has version ${sld.version}`);
  }
  if (!JSON.stringify(sld).includes("Symbolizer")) {
    problems.push("draws nothing");
  }
  if (!isDeepStrictEqual(parseSld(buildSld(sld, saxAdapter), saxAdapter), sld)) {
    problems.push("is not the same after writing it");
  }
  return problems;
}

async function checkStyle(layer: Layer) {
  const problems = await problemsOf(layer).catch((error: unknown) => [String(error)]);
  return { name: layer.join(" "), problems };
}

/** A comparison of the colors of `target` by `compare`. */
interface Comparison {
  readonly target: Pick<ColorLayer, "server" | "layer">;
  readonly compare: () => Promise<ColorResult>;
}

async function checkColors({ target: { server, layer }, compare }: Comparison) {
  try {
    const { compared, colors, problems } = await compare();
    // There can be no warnings at the moment, so that nothing is compared.
    return { name: `${server} ${layer}, ${compared} points with ${colors} colors`, problems };
  } catch (error) {
    return { name: `${server} ${layer}`, problems: [String(error)] };
  }
}

/** Does the comparisons with one server, one after the other. */
async function checkServer(comparisons: readonly Comparison[]) {
  const results = [];
  for (const comparison of comparisons) {
    results.push(await checkColors(comparison));
  }
  return results;
}

const comparisons: readonly Comparison[] = [
  ...COLOR_LAYERS.map((target) => ({ target, compare: () => compareColors(target) })),
  ...RASTER_LAYERS.map((target) => ({ target, compare: () => compareRaster(target) })),
];
const hostOf = ({ target }: Comparison): string => new URL(target.server).host;
const results = (
  await Promise.all([
    ...LAYERS.map(async (layer) => [await checkStyle(layer)]),
    ...[...new Set(comparisons.map(hostOf))].map((host) =>
      checkServer(comparisons.filter((comparison) => hostOf(comparison) === host)),
    ),
  ])
).flat();
for (const { name, problems } of results) {
  console.log(`${problems.length === 0 ? "ok" : "FAILED"}: ${name}`);
  for (const problem of problems.slice(0, 10)) {
    console.log(`  ${problem}`);
  }
}
if (results.some(({ problems }) => problems.length > 0)) {
  process.exitCode = 1;
}
