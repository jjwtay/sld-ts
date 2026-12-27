/** Compares the colors that `rasterColor` gives for values of a server with those in its map images. */
import { findStyle } from "@sld-ts/evaluate";
import { legendOf, rasterColor } from "@sld-ts/legend";
import { parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

import type { ColorResult } from "./colors.ts";
import { type Image, readPng } from "./png.ts";
import { ask, eachInTurn } from "./request.ts";

/** A layer to compare. */
export interface RasterLayer {
  /** The address with `/wms`. */
  readonly server: string;
  readonly layer: string;
  /** West, south, east and north. A pixel of it should be smaller than a cell of the raster. */
  readonly area: readonly [number, number, number, number];
  /** The property with the value in the answer to `GetFeatureInfo`. */
  readonly band: string;
}

const PIXELS = 101;
const PLACES = [10, 30, 50, 70, 90];
/** How much a channel can differ, since GeoServer has 256 colors for a ramp. */
const TOLERANCE = 6;

/**
 * Whether the pixels around `x`, `y` nearly have its color. At an edge between two cells of the raster, the
 * image and the answer about the value can be of different cells.
 */
function isInCell({ pixelAt }: Image, x: number, y: number): boolean {
  const own = pixelAt(x, y);
  return [-1, 0, 1].every((dx) =>
    [-1, 0, 1].every((dy) =>
      pixelAt(x + dx, y + dy).every((channel, i) => Math.abs(channel - (own[i] ?? 0)) <= TOLERANCE),
    ),
  );
}

export async function compareRaster(target: RasterLayer): Promise<ColorResult> {
  const { server, layer, area, band } = target;
  const wms = { service: "WMS", version: "1.1.1" };
  const map = {
    ...wms,
    layers: layer,
    styles: "",
    srs: "EPSG:4326",
    bbox: area.join(","),
    width: String(PIXELS),
    height: String(PIXELS),
  };
  const [document, file] = await Promise.all([
    ask(server, { ...wms, request: "GetStyles", layers: layer }),
    ask(server, { ...map, request: "GetMap", format: "image/png", transparent: "true" }),
  ]);
  const problems: string[] = [];
  const style = findStyle(parseSld(document.toString("utf8"), saxAdapter));
  const onReport = ({ message }: { readonly message: string }) => problems.push(message);
  const entries = style === undefined ? [] : legendOf(style, { onReport });
  const [raster] = entries.flatMap(({ rasters }) => rasters);
  if (raster?.colors === undefined) {
    throw new Error("has no colors for its values");
  }
  const { colors, opacity } = raster;
  const image = readPng(file);
  const seenColors = new Set<string>();
  let compared = 0;
  const points = PLACES.flatMap((x) => PLACES.map((y) => [x, y] as const)).filter(([x, y]) =>
    isInCell(image, x, y),
  );
  await eachInTurn(points, async ([x, y]) => {
    const answer = await ask(server, {
      ...map,
      request: "GetFeatureInfo",
      query_layers: layer,
      info_format: "application/json",
      x: String(x),
      y: String(y),
    });
    const { features } = JSON.parse(answer.toString("utf8")) as {
      features: readonly { readonly properties: Readonly<Record<string, unknown>> }[];
    };
    const value = features[0]?.properties[band];
    if (typeof value !== "number") {
      return;
    }
    const color = rasterColor(colors, value);
    const alpha = (color?.opacity ?? 0) * opacity * 255;
    const seen = image.pixelAt(x, y);
    const own = [1, 3, 5].map((at) => Number.parseInt(color?.color.slice(at, at + 2) ?? "0", 16));
    // The color of a pixel that cannot be seen does not matter.
    const wanted = alpha === 0 ? [alpha] : [alpha, ...own];
    const [red = 0, green = 0, blue = 0, visible = 0] = seen;
    const found = [visible, red, green, blue];
    compared += 1;
    seenColors.add(String(wanted));
    if (wanted.some((channel, i) => Math.abs(channel - (found[i] ?? 0)) > TOLERANCE)) {
      problems.push(`${value} at ${x} ${y}: ${wanted.join()} is ${found.join()} in the map`);
    }
  });
  if (compared === 0) {
    problems.push(`has no value "${band}" in its area`);
  }
  return { compared, colors: seenColors.size, problems };
}
