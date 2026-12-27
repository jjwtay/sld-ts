/** Compares the colors that `drawFeature` gives for features of a server with those in its map images. */
import { drawFeature, findStyle, type Drawing, type Style } from "@sld-ts/evaluate";
import { parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

import { readPng } from "./png.ts";
import { contains, type Geometry, insideOf } from "./polygons.ts";
import { ask, eachInTurn } from "./request.ts";

interface Feature {
  readonly id?: string;
  readonly geometry: Geometry | null;
  readonly properties: Readonly<Record<string, unknown>>;
}

/** A layer to compare. */
export interface ColorLayer {
  /** The address before `/wms` and `/wfs`. */
  readonly server: string;
  readonly layer: string;
  /** West, south, east and north, for a layer that has too many features. */
  readonly area?: readonly [number, number, number, number];
  /**
   * A property and the value that the features on the map have. A layer with a time has more features than
   * those, and its map shows the last ones.
   */
  readonly shown?: readonly [property: string, value: string];
}

/** What was compared for a layer. */
export interface ColorResult {
  readonly compared: number;
  /** The different colors among them. */
  readonly colors: number;
  readonly problems: readonly string[];
}

const PIXELS = 101;
const METERS_IN_DEGREE = 111_319.490_793;
const PIXEL_METERS = 0.000_28;
/** How many features are asked for, and how many of them are compared. */
const [MOST_FEATURES, MOST_POINTS] = [600, 12];
/** How much a channel of a color can differ, since images can have fewer colors. */
const TOLERANCE = 8;

const WHITE = [255, 255, 255];

/** The color of `drawings` on white, or `undefined` when that depends on more than fills. */
function painted(drawings: readonly Drawing[]): readonly number[] | undefined {
  let color: readonly number[] = WHITE;
  for (const drawing of drawings) {
    if (drawing.kind === "polygon" && drawing.fill !== undefined) {
      const { fill } = drawing;
      if (fill.graphic !== undefined || drawing.geometry?.function !== undefined) {
        return undefined;
      }
      const own = [1, 3, 5].map((at) => Number.parseInt(fill.color.slice(at, at + 2), 16));
      color = color.map((below, i) => below + ((own[i] ?? 0) - below) * fill.opacity);
    }
  }
  return color;
}

async function featuresOf({ server, layer, area, shown }: ColorLayer): Promise<readonly Feature[]> {
  const answer = await ask(`${server}/wfs`, {
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames: layer,
    count: String(MOST_FEATURES),
    srsName: "EPSG:4326",
    outputFormat: "application/json",
    ...(area !== undefined && { bbox: `${area.join(",")},EPSG:4326` }),
  });
  const { features } = JSON.parse(answer.toString("utf8")) as { features: readonly Feature[] };
  if (features.length === MOST_FEATURES) {
    throw new Error("has more features than are asked for");
  }
  return shown === undefined
    ? features
    : features.filter(({ properties }) => properties[shown[0]] === shown[1]);
}

/** The colors around the middle of the map image at `point`, without those of thin lines and texts. */
async function colorAt(
  server: string,
  layer: string,
  [x = 0, y = 0]: readonly number[],
  half: number,
) {
  const image = readPng(
    await ask(`${server}/wms`, {
      service: "WMS",
      version: "1.1.1",
      request: "GetMap",
      layers: layer,
      styles: "",
      srs: "EPSG:4326",
      bbox: [x - half, y - half, x + half, y + half].join(","),
      width: String(PIXELS),
      height: String(PIXELS),
      format: "image/png",
      bgcolor: "0xFFFFFF",
    }),
  );
  const middle = (PIXELS - 1) / 2;
  const near = [-4, -2, 0, 2, 4].flatMap((dx) =>
    [-4, -2, 0, 2, 4].map((dy) => image.pixelAt(middle + dx, middle + dy).slice(0, 3)),
  );
  return near.toSorted(
    (a, b) =>
      near.filter((each) => String(each) === String(b)).length -
      near.filter((each) => String(each) === String(a)).length,
  )[0];
}

/** What `style` draws at `point`: all features there in one pass, and then in the next. */
function drawnAt(
  style: Style,
  features: readonly Feature[],
  point: readonly number[],
  scale: number,
  onReport: (message: string) => void,
): readonly Drawing[] {
  return features
    .filter(({ geometry }) => geometry !== null && contains(geometry, point))
    .flatMap((feature) =>
      drawFeature(style, feature, { scale, onReport: ({ message }) => onReport(message) }),
    )
    .toSorted((a, b) => a.pass - b.pass);
}

/** Compares features of `layer`, with rules that differ as far as there are any. */
export async function compareColors(target: ColorLayer): Promise<ColorResult> {
  const { server, layer, area = [-180, -90, 180, 90] } = target;
  const [west, south, east, north] = area;
  const [document, features] = await Promise.all([
    ask(`${server}/wms`, {
      service: "WMS",
      version: "1.1.1",
      request: "GetStyles",
      layers: layer,
    }),
    featuresOf(target),
  ]);
  const style = findStyle(parseSld(document.toString("utf8"), saxAdapter));
  if (style === undefined) {
    throw new Error("has no style");
  }
  const problems = new Set<string>();
  const byColor = new Map<
    string,
    { point: readonly number[]; half: number; color: readonly number[] }[]
  >();
  for (const { geometry } of features) {
    const inside = geometry === null ? undefined : insideOf(geometry);
    const [x = 0, y = 0] = inside?.point ?? [];
    // Other features outside of the area were not asked for.
    if (inside !== undefined && x > west && x < east && y > south && y < north) {
      const half = inside.width / 2;
      const scale = (2 * half * METERS_IN_DEGREE) / (PIXELS * PIXEL_METERS);
      const drawings = drawnAt(style, features, inside.point, scale, (message) =>
        problems.add(message),
      );
      const color = painted(drawings);
      if (color !== undefined) {
        const same = byColor.get(String(color)) ?? [];
        byColor.set(String(color), [...same, { point: inside.point, half, color }]);
      }
    }
  }
  const each = Math.max(1, Math.ceil(MOST_POINTS / byColor.size));
  const chosen = [...byColor.values()].flatMap((same) => same.slice(0, each)).slice(0, MOST_POINTS);
  await eachInTurn(chosen, async ({ point, half, color }) => {
    const seen = (await colorAt(server, layer, point, half)) ?? [];
    if (color.some((channel, i) => Math.abs(channel - (seen[i] ?? 0)) > TOLERANCE)) {
      problems.add(
        `at ${point.join(" ")}: ${color.map(Math.round).join()} is ${seen.join()} in the map`,
      );
    }
  });
  return { compared: chosen.length, colors: byColor.size, problems: [...problems] };
}
