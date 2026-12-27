import type { IntervalColors, RasterColor, RasterColors, ValueColor } from "../types.js";
import { valueOf } from "./expression.js";
import type { ColorMap100, Parameter, RasterSymbolizer } from "./parts.js";
import { cssColor, type Reader } from "./reader.js";
import { isUnknown } from "./unknown.js";
import { numberOf } from "./value.js";

type ColorMap110 = Exclude<NonNullable<RasterSymbolizer["ColorMap"]>, ColorMap100>;
type Categorize = NonNullable<ColorMap110["Categorize"]>;
type Interpolate = NonNullable<ColorMap110["Interpolate"]>;

/** `text` as a color that can be mixed with others. */
function mixableColor(text: string, reader: Reader): string | undefined {
  const color = cssColor(text);
  if (/^#[\da-f]{6}$/i.test(color)) {
    return color;
  }
  reader.report(`the color "${text}" of a raster is not #rrggbb`);
  return undefined;
}

type Entry100 = NonNullable<ColorMap100["ColorMapEntry"]>[number];

function entryOf(entry: Entry100, reader: Reader): ValueColor | undefined {
  const value =
    entry.quantity === undefined ? undefined : reader.plainNumber("quantity", entry.quantity);
  if (value === undefined) {
    reader.report("a color of a raster has no quantity, and is left out");
    return undefined;
  }
  const text = reader.plain("color", entry.color);
  const color = text === undefined ? undefined : mixableColor(text, reader);
  const label = entry.label === undefined ? undefined : reader.plain("label", entry.label);
  return color === undefined
    ? undefined
    : {
        value,
        color,
        opacity:
          (entry.opacity === undefined
            ? undefined
            : reader.plainNumber("opacity", entry.opacity)) ?? 1,
        ...(label !== undefined && { label }),
      };
}

const isInOrder = (values: readonly number[]): boolean =>
  values.every((value, i) => value >= (values[i - 1] ?? -Infinity));

/** Each of `entries` for the values below its own, down to that of the one before, as GeoServer has it. */
const intervalsOf = (entries: readonly ValueColor[]): IntervalColors => ({
  kind: "intervals",
  boundary: "above",
  entries: entries.map(({ value: to, ...color }, i) => {
    const from = entries[i - 1]?.value;
    return { ...(from !== undefined && { from }), to, ...color };
  }),
});

function colors100(
  { type = "ramp", ColorMapEntry = [] }: ColorMap100,
  reader: Reader,
): RasterColors | undefined {
  const found = ColorMapEntry.flatMap((entry) => entryOf(entry, reader) ?? []);
  const isSorted = isInOrder(found.map(({ value }) => value));
  if (!isSorted) {
    reader.report("the colors of a raster are not in the order of their quantities");
  }
  const entries = isSorted ? found : found.toSorted((a, b) => a.value - b.value);
  switch (type.trim().toLowerCase()) {
    case "ramp":
      return { kind: "ramp", curve: "linear", entries };
    case "intervals":
      return intervalsOf(entries);
    case "values":
      return { kind: "values", entries };
    default:
      reader.report(`the type "${type}" of the colors of a raster is not known`);
      return undefined;
  }
}

/** The color that `parameter` is. */
function colorIn(parameter: Parameter | undefined, reader: Reader): RasterColor | undefined {
  const text = reader.text("Value", parameter, undefined);
  const color = text === undefined ? undefined : mixableColor(text, reader);
  return color === undefined ? undefined : { color, opacity: 1 };
}

function categoriesOf(
  { items = [], threshholdsBelongTo = "succeeding" }: Categorize,
  reader: Reader,
): IntervalColors | undefined {
  const thresholds = items
    .filter(({ kind }) => kind === "Threshold")
    .map((threshold) => numberOf(valueOf(threshold, reader.scope)));
  const known = thresholds.filter((threshold) => typeof threshold === "number");
  const values = items.filter(({ kind }) => kind === "Value");
  if (known.length < thresholds.length || !isInOrder(known)) {
    const cause = thresholds.find(isUnknown)?.cause ?? "they are not in order, or have no value";
    reader.report(`the thresholds of a raster are not used: ${cause}`);
    return undefined;
  }
  return {
    kind: "intervals",
    boundary: threshholdsBelongTo === "preceding" ? "below" : "above",
    entries: values.flatMap((value, i) => {
      const [color, from, to] = [colorIn(value, reader), known[i - 1], known[i]];
      return color === undefined
        ? []
        : { ...(from !== undefined && { from }), ...(to !== undefined && { to }), ...color };
    }),
  };
}

function interpolationOf(
  { InterpolationPoint, mode = "linear" }: Interpolate,
  reader: Reader,
): RasterColors | undefined {
  if (mode === "cubic") {
    reader.report('the interpolation "cubic" is not known');
    return undefined;
  }
  const entries = InterpolationPoint.flatMap(({ Data: value, Value }) => {
    const color = colorIn(Value, reader);
    return color === undefined ? [] : { value, ...color };
  });
  return { kind: "ramp", curve: mode, entries: entries.toSorted((a, b) => a.value - b.value) };
}

/** The colors that `symbolizer` has for the values of a raster. */
export function rasterColorsOf(
  { ColorMap, ContrastEnhancement = {} }: RasterSymbolizer,
  reader: Reader,
): RasterColors | undefined {
  if (ColorMap === undefined) {
    return undefined;
  }
  const { Normalize, Histogram, GammaValue = 1 } = ContrastEnhancement;
  if (Normalize !== undefined || Histogram !== undefined || GammaValue !== 1) {
    reader.report("the contrast of a raster changes its colors, which is not worked out");
  }
  if ("Categorize" in ColorMap && ColorMap.Categorize !== undefined) {
    return categoriesOf(ColorMap.Categorize, reader);
  }
  if ("Interpolate" in ColorMap && ColorMap.Interpolate !== undefined) {
    return interpolationOf(ColorMap.Interpolate, reader);
  }
  return "ColorMapEntry" in ColorMap ? colors100(ColorMap, reader) : undefined;
}
