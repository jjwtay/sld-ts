import { isUnknown } from "../unknown.js";
import { booleanOf, comparison } from "../value.js";
import { type SldFunction, withKnown } from "./function.js";

/** A function that compares two values. Nothing is true of one that is not there. */
const comparing = (fits: (order: number) => boolean): SldFunction =>
  withKnown((a = null, b = null) => {
    const order = comparison(a, b);
    return order !== undefined && fits(order);
  });

const ifThenElse: SldFunction = ([condition = null, yes = null, no = null]) => {
  const fits = booleanOf(condition);
  return isUnknown(fits) ? fits : fits ? yes : no;
};

/** The functions for conditions, by their name in small letters. */
export const CONDITION_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  if_then_else: ifThenElse,
  equalto: comparing((order) => order === 0),
  notequalto: withKnown((a = null, b = null) => comparison(a, b) !== 0),
  lessthan: comparing((order) => order < 0),
  lessequalthan: comparing((order) => order <= 0),
  greaterthan: comparing((order) => order > 0),
  greaterequalthan: comparing((order) => order >= 0),
  between: withKnown((value = null, low = null, high = null) => {
    const [from, to] = [comparison(value, low), comparison(value, high)];
    return from !== undefined && to !== undefined && from >= 0 && to <= 0;
  }),
  isnull: withKnown((value = null) => value === null),
  not: withKnown((value = null) => booleanOf(value) === false),
  in: withKnown((value = null, ...list) => list.some((item) => comparison(value, item) === 0)),
};
