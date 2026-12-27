import type { DrawnRule, RuleOptions, Style } from "../types.js";
import { drawingOf } from "./drawing.js";
import { isAtScale, isForType, isIncluded } from "./included.js";
import { graphicOf } from "./paint.js";
import type { Rule, Symbolizer } from "./parts.js";
import { passesOf } from "./passes.js";
import { rasterColorsOf } from "./raster-colors.js";
import { Reader } from "./reader.js";
import { type Scope, versionOf } from "./scope.js";

type Place = Pick<DrawnRule, "pass" | "rule">;

function drawnBy(
  symbolizer: Symbolizer,
  place: Place,
  reader: Reader,
): DrawnRule["drawings"][number] | undefined {
  if (symbolizer.kind === "RasterSymbolizer") {
    const colors = rasterColorsOf(symbolizer, reader);
    return {
      kind: "raster",
      opacity: reader.number("Opacity", symbolizer.Opacity, 1),
      ...(colors !== undefined && { colors }),
    };
  }
  const drawing =
    symbolizer.kind === "TextSymbolizer" ? undefined : drawingOf(symbolizer, place, reader);
  return drawing?.kind === "text" ? undefined : drawing;
}

function drawnRule(rule: Rule, place: Place, reader: Reader): DrawnRule {
  const { Name, Description, LegendGraphic, MinScaleDenominator, MaxScaleDenominator } = rule;
  const title = rule.Title ?? Description?.Title;
  const abstract = rule.Abstract ?? Description?.Abstract;
  return {
    ...place,
    ...(Name !== undefined && { name: Name }),
    ...(title !== undefined && { title }),
    ...(abstract !== undefined && { abstract }),
    ...(MinScaleDenominator !== undefined && { minScale: MinScaleDenominator }),
    ...(MaxScaleDenominator !== undefined && { maxScale: MaxScaleDenominator }),
    isForRest: rule.ElseFilter !== undefined,
    ...(LegendGraphic !== undefined && { graphic: graphicOf(LegendGraphic.Graphic, reader) }),
    drawings: rule.Symbolizer.filter((symbolizer) => isIncluded(symbolizer, "legend")).flatMap(
      (symbolizer) => drawnBy(symbolizer, place, reader) ?? [],
    ),
  };
}

/**
 * Works out what each rule of a style draws, whichever features there are. It is what a legend is made of,
 * so what GeoServer has only for the map is left out, and so are labels.
 *
 * @param style - The style, such as the one that `findStyle` gives.
 * @param options - The scale of the map, an example of a feature, and more; see {@link RuleOptions}.
 * @returns The rules, in the order of drawing. Filters are not looked at.
 */
export function drawRules(style: Style, options: RuleOptions = {}): readonly DrawnRule[] {
  const scope: Scope = { feature: options.example, options, version: versionOf(style) };
  return passesOf(style).flatMap((each, pass) =>
    !isForType(each, options.typeName) || !isIncluded(each, "legend")
      ? []
      : each.rules.flatMap((rule, place) => {
          const report = (message: string) => options.onReport?.({ pass, rule: place, message });
          if (rule.kind === "OnlineResource") {
            report(`the rules are in another document: ${rule.href}`);
            return [];
          }
          return isAtScale(rule, options.scale) && isIncluded(rule, "legend")
            ? drawnRule(rule, { pass, rule: place }, new Reader(scope, report))
            : [];
        }),
  );
}
