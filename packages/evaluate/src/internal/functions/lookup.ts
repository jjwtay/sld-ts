import { isUnknown, Unknown } from "../unknown.js";
import { comparison, numberOf, textOf, type Value } from "../value.js";

export type Pair = readonly [data: Value, value: Value];

/** The value of the pair whose data is equal to `lookup`, or no value. */
export function recoded(lookup: Value, pairs: readonly Pair[]): Value {
  if (isUnknown(lookup)) {
    return lookup;
  }
  for (const [data, value] of pairs) {
    if (isUnknown(data)) {
      return data;
    }
    if (comparison(lookup, data) === 0) {
      return value;
    }
  }
  return null;
}

/** `first`, or the value after the last threshold that `lookup` reaches. */
export function categorized(
  lookup: Value,
  first: Value,
  steps: readonly (readonly [threshold: Value, value: Value])[],
  belongsTo: "succeeding" | "preceding",
): Value {
  if (isUnknown(lookup) || lookup === null) {
    return lookup;
  }
  let result = first;
  for (const [threshold, value] of steps) {
    if (isUnknown(threshold)) {
      return threshold;
    }
    const order = comparison(lookup, threshold);
    if (order === undefined || order < 0 || (order === 0 && belongsTo === "preceding")) {
      return result;
    }
    result = value;
  }
  return result;
}

/** How far between two points a value is, from 0 to 1, by the mode of the interpolation. */
const MODES: Readonly<Record<string, (part: number) => number>> = {
  linear: (part) => part,
  cosine: (part) => (1 - Math.cos(part * Math.PI)) / 2,
};

const between = (from: number, to: number, part: number): number => from + (to - from) * part;

function colorBetween(from: Value, to: Value, part: number): Value {
  const channels = [from, to].map((color) =>
    isUnknown(color)
      ? []
      : (/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(textOf(color).trim()) ?? [])
          .slice(1)
          .map((hex) => Number.parseInt(hex, 16)),
  );
  const [start = [], end = []] = channels;
  if (start.length === 0 || end.length === 0) {
    return new Unknown("a color to interpolate is not #rrggbb");
  }
  const mixed = start.map((channel, i) => Math.round(between(channel, end[i] ?? 0, part)));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function valueBetween(from: Value, to: Value, part: number): Value {
  const [start, end] = [numberOf(from), numberOf(to)];
  if (isUnknown(start) || isUnknown(end)) {
    return isUnknown(start) ? start : end;
  }
  return start === null || end === null ? null : between(start, end, part);
}

/** The value for `lookup` between those of the two `points` around it. */
export function interpolated(
  lookup: Value,
  points: readonly Pair[],
  { method = "numeric", mode = "linear" }: { readonly method?: string; readonly mode?: string },
): Value {
  const at = numberOf(lookup);
  const curve = MODES[mode];
  if (at === null || isUnknown(at)) {
    return at;
  }
  if (curve === undefined) {
    return new Unknown(`the interpolation "${mode}" is not known`);
  }
  let [previous] = points;
  for (const point of points) {
    const data = numberOf(point[0]);
    if (data === null || isUnknown(data)) {
      return data;
    }
    if (at <= data) {
      const from = previous === undefined ? null : numberOf(previous[0]);
      if (previous === undefined || typeof from !== "number" || from === data) {
        return point[1];
      }
      const part = curve((at - from) / (data - from));
      return method === "color"
        ? colorBetween(previous[1], point[1], part)
        : valueBetween(previous[1], point[1], part);
    }
    previous = point;
  }
  return previous?.[1] ?? null;
}
