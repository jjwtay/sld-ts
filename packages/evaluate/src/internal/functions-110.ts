import type { Expression, Parameter } from "./parts.js";
import { categorized, interpolated, recoded } from "./functions/lookup.js";
import { isUnknown, Unknown } from "./unknown.js";
import { isKnown, numberOf, textOf, type Value } from "./value.js";

/** The functions that are elements of SE 1.1.0. */
export type Function110 = Extract<Expression, { readonly fallbackValue: string }>;
type Categorize = Extract<Function110, { readonly kind: "Categorize" }>;
type ValueOf = (parameter: Parameter | undefined) => Value;

/** The thresholds of `items`, each with the value after it. */
function stepsOf(items: NonNullable<Categorize["items"]>, valueOf: ValueOf) {
  return items.flatMap((item, i) =>
    item.kind === "Threshold" ? [[valueOf(item), valueOf(items[i + 1])] as const] : [],
  );
}

/** `text` with `change`, unless it has no value. */
function changed(text: Value, change: (text: string) => Value): Value {
  return text === null || isUnknown(text) ? text : change(textOf(text));
}

function substring(text: string, position: Value, length: Value): Value {
  const [start, count] = [numberOf(position), numberOf(length)];
  if (isUnknown(start) || isUnknown(count)) {
    return isUnknown(start) ? start : count;
  }
  // The first character has the position 1.
  if ((start ?? 1) <= 0 || (count ?? 1) <= 0) {
    return "";
  }
  const from = (start ?? 1) - 1;
  return text.slice(from, count === null ? undefined : from + count);
}

/** `text` without each `sign` at its start, or at its end, or both. */
function trimmed(text: string, sign: string, position: string): string {
  const signs = [...text];
  const first = signs.findIndex((each) => each !== sign);
  const last = signs.findLastIndex((each) => each !== sign);
  return signs
    .slice(
      position === "trailing" ? 0 : first === -1 ? signs.length : first,
      position === "leading" ? undefined : last + 1,
    )
    .join("");
}

function resultOf(expression: Function110, valueOf: ValueOf): Value {
  switch (expression.kind) {
    case "Categorize": {
      const { LookupValue, items = [], threshholdsBelongTo = "succeeding" } = expression;
      const steps = stepsOf(items, valueOf);
      return categorized(valueOf(LookupValue), valueOf(items[0]), steps, threshholdsBelongTo);
    }
    case "Interpolate": {
      const { LookupValue, InterpolationPoint, method = "numeric", mode = "linear" } = expression;
      const points = InterpolationPoint.map(({ Data, Value }) => [Data, valueOf(Value)] as const);
      return interpolated(valueOf(LookupValue), points, { method, mode });
    }
    case "Recode": {
      const pairs = expression.MapItem.map(({ Data, Value }) => [Data, valueOf(Value)] as const);
      return recoded(valueOf(expression.LookupValue), pairs);
    }
    case "Concatenate": {
      const values = expression.StringValue.map(valueOf);
      const known = values.filter(isKnown);
      return values.find(isUnknown) ?? known.map(textOf).join("");
    }
    case "ChangeCase":
      return changed(valueOf(expression.StringValue), (text) =>
        expression.direction === "toLower" ? text.toLowerCase() : text.toUpperCase(),
      );
    case "Trim": {
      const { StringValue, stripOffChar = " ", stripOffPosition = "leading" } = expression;
      return changed(valueOf(StringValue), (text) => trimmed(text, stripOffChar, stripOffPosition));
    }
    case "StringLength":
      return changed(valueOf(expression.StringValue), (text) => text.length);
    case "Substring":
      return changed(valueOf(expression.StringValue), (text) =>
        substring(text, valueOf(expression.Position), valueOf(expression.Length)),
      );
    default:
      return new Unknown(`the function "${expression.kind}" is not known`);
  }
}

/** The result of `expression`, or its own `fallbackValue` when it has none. */
export function called110(expression: Function110, valueOf: ValueOf): Value {
  const result = resultOf(expression, valueOf);
  return result === null || isUnknown(result) ? expression.fallbackValue : result;
}
