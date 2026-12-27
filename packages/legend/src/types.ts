/** Shared public types of @sld-ts/legend. */
import type { DrawnRule, RasterDrawing, RuleOptions } from "@sld-ts/evaluate";

/** The options of `legendOf`: the scale of the map, an example of a feature, and more. */
export type LegendOptions = RuleOptions;

/** The entry of a legend for a rule of the style. */
export interface LegendEntry extends Omit<DrawnRule, "drawings"> {
  /** What the rule draws for a feature, but for labels. It is empty when that is only a label or a raster. */
  readonly drawings: readonly Exclude<DrawnRule["drawings"][number], RasterDrawing>[];
  /** How the rule draws rasters, with an entry of the legend for each of their colors. */
  readonly rasters: readonly RasterDrawing[];
}
