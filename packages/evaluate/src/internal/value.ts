import { isUnknown, Unknown } from "./unknown.js";

/** `null` is a property without a value. */
export type Scalar = string | number | boolean | null;
export type Value = Scalar | Unknown;

export const isKnown = (value: Value): value is Scalar => !isUnknown(value);

/** The number that `text` is, if it is one. */
export function parsedNumber(text: string): number | undefined {
  return /^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?\s*$/.test(text) ? Number(text) : undefined;
}

/** `value` as a number. */
export function numberOf(value: Value): number | null | Unknown {
  if (value === null || typeof value === "number" || isUnknown(value)) {
    return value;
  }
  return parsedNumber(String(value)) ?? new Unknown(`"${value}" is not a number`);
}

/** `value` as a text. No value is an empty one. */
export const textOf = (value: Scalar): string => (value === null ? "" : String(value));

/** `value` as a condition. */
export function booleanOf(value: Value): boolean | Unknown {
  return isUnknown(value) ? value : value === true || value === "true";
}

/** Below 0 when `a` comes first, 0 when they are equal, and `undefined` when one has no value. */
export function comparison(a: Scalar, b: Scalar, matchCase = true): number | undefined {
  if (a === null || b === null) {
    return undefined;
  }
  const [first, second] = [String(a), String(b)].map((text) =>
    matchCase ? text : text.toLowerCase(),
  ) as [string, string];
  if (first === second) {
    return 0;
  }
  const [x, y] = [parsedNumber(first), parsedNumber(second)];
  if (x !== undefined && y !== undefined) {
    // Two texts such as "007" and "7" are not equal, but have an order.
    const areTexts = typeof a === "string" && typeof b === "string";
    return x === y && areTexts ? (first < second ? -1 : 1) : x - y;
  }
  return first < second ? -1 : 1;
}
