import { valueOf, valueOfText } from "./expression.js";
import type { NamedParameter, Parameter, WithCss } from "./parts.js";
import type { Scope } from "./scope.js";
import { isUnknown } from "./unknown.js";
import { numberOf, type Scalar, textOf, type Value } from "./value.js";

/**
 * A color for CSS. GeoServer reads it as a number, so it can be `0xrrggbb`, or have lost the zeros at its
 * start, as in the data of some servers.
 */
export const cssColor = (text: string): string =>
  text
    .trim()
    .replace(/^(?:0x|#)([\da-f]{1,6})$/i, (_, digits: string) => `#${digits.padStart(6, "0")}`);

/** Reads the values of a symbolizer. What cannot be worked out is reported, and is the default. */
export class Reader {
  constructor(
    readonly scope: Scope,
    readonly report: (message: string) => void,
  ) {}

  /** `value`, or `otherwise` when it is unknown or there is none. */
  private known<T extends Scalar, D>(name: string, value: T | Value, otherwise: D): T | D {
    if (isUnknown(value)) {
      this.report(`${name}: ${value.cause}`);
      return otherwise;
    }
    return value === null || value === "" ? otherwise : (value as T);
  }

  number<D>(name: string, parameter: Parameter | undefined, otherwise: D): number | D {
    return this.known<number, D>(name, this.numberIn(parameter), otherwise);
  }

  private numberIn(parameter: Parameter | undefined): Value {
    const value = valueOf(parameter, this.scope);
    return value === "" ? null : numberOf(value);
  }

  text<D>(name: string, parameter: Parameter | undefined, otherwise: D): string | D {
    const value = this.known<Scalar, null>(name, valueOf(parameter, this.scope), null);
    return value === null ? otherwise : textOf(value);
  }

  /** A color for CSS. */
  color(name: string, parameter: Parameter | undefined, otherwise: string): string {
    return cssColor(this.text(name, parameter, otherwise));
  }

  /** The value of a text of a style, such as an address. */
  plain(name: string, text: string): string | undefined {
    const value = this.known<Scalar, null>(name, valueOfText(text, this.scope), null);
    return value === null ? undefined : textOf(value);
  }

  /** The number that a text of a style is. */
  plainNumber(name: string, text: string): number | undefined {
    const value = this.plain(name, text);
    return value === undefined
      ? undefined
      : this.known<number, undefined>(name, numberOf(value), undefined);
  }

  /** One of `words`. */
  word<W extends string>(
    name: string,
    parameter: Parameter | undefined,
    words: readonly W[],
    otherwise: W,
  ): W {
    const text = this.text(name, parameter, otherwise).toLowerCase();
    const word = words.find((each) => each === text);
    if (word === undefined) {
      this.report(`${name}: "${text}" is not known`);
    }
    return word ?? otherwise;
  }

  /** Numbers with commas or spaces between. */
  numbers(name: string, parameter: Parameter | undefined): readonly number[] {
    const values = this.text(name, parameter, "")
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(numberOf);
    const unknown = values.find(isUnknown);
    if (unknown !== undefined) {
      this.report(`${name}: ${unknown.cause}`);
      return [];
    }
    return values.filter((value) => typeof value === "number");
  }
}

/** The parameters of CSS that `part` has with `name`. */
export const cssOf = (part: WithCss | undefined, name: string): readonly NamedParameter[] =>
  (part?.CssParameter ?? part?.SvgParameter ?? []).filter((parameter) => parameter.name === name);
