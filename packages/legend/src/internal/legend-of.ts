import { drawRules, type Style } from "@sld-ts/evaluate";

import type { LegendEntry, LegendOptions } from "../types.js";

/**
 * Makes the legend of a style.
 *
 * @param style - The style, such as the one that `findStyle` of `@sld-ts/evaluate` gives.
 * @param options - The scale of the map, an example of a feature, and more; see {@link LegendOptions}.
 * @returns An entry for each rule that is for a legend, in the order of drawing, as plain data.
 *
 * @example
 * ```ts
 * import { findStyle } from "@sld-ts/evaluate";
 * import { legendOf } from "@sld-ts/legend";
 *
 * const style = findStyle(sld, { layer: "roads" });
 * const entries = style ? legendOf(style, { scale: 25_000 }) : [];
 * entries.map(({ title, name }) => title ?? name); // ["Motorways", "Other roads"]
 * ```
 */
export const legendOf = (style: Style, options?: LegendOptions): readonly LegendEntry[] =>
  drawRules(style, options).map(({ drawings, ...rule }) => ({
    ...rule,
    drawings: drawings.filter((drawing) => drawing.kind !== "raster"),
    rasters: drawings.filter((drawing) => drawing.kind === "raster"),
  }));
