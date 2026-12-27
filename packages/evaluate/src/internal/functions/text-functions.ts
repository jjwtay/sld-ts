import { textOf } from "../value.js";
import { type SldFunction, withKnown } from "./function.js";

/** A function of a text, which has no value for none. */
const ofText = (change: (text: string) => string | number): SldFunction =>
  withKnown((text = null) => (text === null ? null : change(textOf(text))));

/** The functions for texts, by their name in small letters. */
export const TEXT_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  strtrim: ofText((text) => text.trim()),
  strtolowercase: ofText((text) => text.toLowerCase()),
  strtouppercase: ofText((text) => text.toUpperCase()),
  strlength: ofText((text) => text.length),
  strconcat: withKnown((...texts) => texts.map(textOf).join("")),
  concatenate: withKnown((...texts) => texts.map(textOf).join("")),
  strsubstring: withKnown((text = null, start = null, end = null) =>
    text === null ? null : textOf(text).slice(Number(start), Number(end)),
  ),
  strsubstringstart: withKnown((text = null, start = null) =>
    text === null ? null : textOf(text).slice(Number(start)),
  ),
  strindexof: withKnown((text = null, part = null) =>
    text === null ? null : textOf(text).indexOf(textOf(part)),
  ),
};
