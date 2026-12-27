/**
 * Reads styles from public servers, and fails when something in them is not read, or is not the same after
 * writing it.
 *
 * It is not a part of `npm run check`, so that a server being down never blocks a change. Run it with
 * `npm run check:live`, which builds the packages first.
 */
import process from "node:process";
import { isDeepStrictEqual } from "node:util";

import { buildSld, parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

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

const TIMEOUT_MS = 30_000;

async function styleOf([server, layer, version]: Layer): Promise<string> {
  const query = new URLSearchParams({
    service: "WMS",
    // MapServer gives SLD 1.1.0 only with this version of WMS.
    version: version === "1.1.0" ? "1.3.0" : "1.1.1",
    request: "GetStyles",
    layers: layer,
    sld_version: version,
  });
  const response = await fetch(`${server}?${query}`, {
    headers: { "user-agent": "sld-check" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.text();
}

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

const results = await Promise.all(
  LAYERS.map(async (layer) => {
    const problems = await problemsOf(layer).catch((error: unknown) => [String(error)]);
    return { layer, problems };
  }),
);
for (const { layer, problems } of results) {
  console.log(`${problems.length === 0 ? "ok" : "FAILED"}: ${layer.join(" ")}`);
  for (const problem of problems.slice(0, 10)) {
    console.log(`  ${problem}`);
  }
}
if (results.some(({ problems }) => problems.length > 0)) {
  process.exitCode = 1;
}
