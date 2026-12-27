import type { Drawing, DrawOptions, Style, StyledFeature } from "../types.js";
import { applyingRules } from "./applying-rules.js";
import { drawingOf } from "./drawing.js";
import type { Pass } from "./parts.js";
import { passesOf } from "./passes.js";
import { Reader } from "./reader.js";
import type { Scope } from "./scope.js";

/** Whether `pass` is for the features of the type `typeName`. `Feature` is any type. */
function isForType({ FeatureTypeName }: Pass, typeName: string | undefined): boolean {
  const [own, wanted] = [FeatureTypeName, typeName].map((name) =>
    name?.trim().toLowerCase().split(":").at(-1),
  );
  return !own || wanted === undefined || own === "feature" || own === wanted;
}

/**
 * Works out how a feature is drawn with a style: which rules apply, and with which colors, sizes and
 * texts. Both versions of SLD give the same, but for
 * the place of a label without an anchor.
 *
 * @param style - The style, such as the one that {@link findStyle} gives.
 * @param feature - The feature, such as one of GeoJSON.
 * @param options - The scale of the map, and more; see {@link DrawOptions}.
 * @returns What to draw, in the order of drawing, as plain data for any map. It is empty when no rule
 * applies. To draw several features, sort by `pass` first: all features are drawn with the first
 * `FeatureTypeStyle` before any is with the next.
 *
 * @example
 * ```ts
 * import { drawFeature, findStyle } from "@sld-ts/evaluate";
 *
 * const style = findStyle(sld, { layer: "roads" });
 * const drawings = style && drawFeature(style, feature, { scale: 25_000 });
 * // [{ kind: "line", stroke: { color: "#ff0000", width: 2, ... }, pass: 0, ... }]
 * ```
 */
export function drawFeature(
  style: Style,
  feature: StyledFeature,
  options: DrawOptions = {},
): readonly Drawing[] {
  const version = "FeatureTypeStyle" in style ? "1.0.0" : "1.1.0";
  const scope: Scope = { feature, options, version };
  return passesOf(style).flatMap((pass, place) => {
    if (pass === undefined || !isForType(pass, options.typeName)) {
      return [];
    }
    if (pass.Transformation !== undefined) {
      const { name } = pass.Transformation.Function;
      options.onReport?.({
        pass: place,
        message: `the features are changed with "${name}" first, which is not known`,
      });
      return [];
    }
    const report = (rule: number, message: string) =>
      options.onReport?.({ pass: place, rule, message });
    return applyingRules(pass, scope, report).flatMap(([rule, { Symbolizer }]) => {
      const reader = new Reader(scope, (message) => report(rule, message));
      return Symbolizer.flatMap(
        (symbolizer) => drawingOf(symbolizer, { pass: place, rule }, reader) ?? [],
      );
    });
  });
}
