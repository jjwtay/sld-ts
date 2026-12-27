import { isUnknown } from "../unknown.js";
import { numberOf, textOf } from "../value.js";
import { type SldFunction, withKnown, withNumbers } from "./function.js";
import { formattedNumber } from "./number-format.js";

const one = (calculate: (x: number) => number): SldFunction =>
  withNumbers(1, (x = 0) => calculate(x));
const two = (calculate: (x: number, y: number) => number): SldFunction =>
  withNumbers(2, (x = 0, y = 0) => calculate(x, y));

/** The functions for numbers, by their name in small letters. */
export const NUMBER_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  abs: one(Math.abs),
  ceil: one(Math.ceil),
  floor: one(Math.floor),
  round: one(Math.round),
  sqrt: one(Math.sqrt),
  exp: one(Math.exp),
  log: one(Math.log),
  sin: one(Math.sin),
  cos: one(Math.cos),
  tan: one(Math.tan),
  toradians: one((degrees) => (degrees * Math.PI) / 180),
  todegrees: one((radians) => (radians * 180) / Math.PI),
  atan2: two(Math.atan2),
  pow: two((x, y) => x ** y),
  min: two(Math.min),
  max: two(Math.max),
  pi: withNumbers(0, () => Math.PI),
  numberformat: withKnown((pattern = null, value = null) => {
    const number = numberOf(value);
    return number === null || isUnknown(number) ? number : formattedNumber(textOf(pattern), number);
  }),
};
