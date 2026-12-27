import type { Scope } from "../scope.js";
import { isUnknown, Unknown } from "../unknown.js";
import { isKnown, numberOf, type Scalar, type Value } from "../value.js";

/** A function of GeoServer. It gets the arguments that are unknown too, since not all have to matter. */
export type SldFunction = (args: readonly Value[], scope: Scope) => Value;

/** A function for which all arguments matter. */
export const withKnown =
  (calculate: (...args: readonly Scalar[]) => Value): SldFunction =>
  (args) =>
    args.find(isUnknown) ?? calculate(...args.filter(isKnown));

/** A function of `count` numbers. It has no value when one of them has none. */
export const withNumbers =
  (count: number, calculate: (...args: readonly number[]) => number): SldFunction =>
  (args) => {
    if (args.length !== count) {
      return new Unknown(`a function has ${args.length} arguments instead of ${count}`);
    }
    const numbers = args.map(numberOf);
    const unknown = numbers.find(isUnknown);
    if (unknown !== undefined) {
      return unknown;
    }
    const known = numbers.filter((value) => typeof value === "number");
    if (known.length < count) {
      return null;
    }
    const result = calculate(...known);
    return Number.isFinite(result) ? result : new Unknown("a calculation has no result");
  };
