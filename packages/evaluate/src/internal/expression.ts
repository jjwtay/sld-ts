import { getChildren, isXmlText, TEXT_KEY, type XmlNode } from "@xmlez/adapter";

import { parsedCql } from "./cql.js";
import { called110 } from "./functions-110.js";
import { called } from "./functions/call.js";
import type { Expression, Parameter } from "./parts.js";
import type { Scope } from "./scope.js";
import { textParts } from "./text-parts.js";
import { isUnknown, Unknown } from "./unknown.js";
import { isKnown, numberOf, textOf, type Value } from "./value.js";

/** The property `name` of the feature, with or without the prefix that a style can have. */
function propertyOf(name: string, { feature }: Scope): Value {
  if (feature === undefined) {
    return new Unknown(`the property "${name}" depends on the feature`);
  }
  const properties = feature.properties ?? {};
  const local = name.slice(name.lastIndexOf(":") + 1);
  const key = [name, local].find((each) => Object.hasOwn(properties, each));
  if (key === undefined) {
    return new Unknown(`the feature has no property "${name}"`);
  }
  const value = properties[key] ?? null;
  return value === null || ["string", "number", "boolean"].includes(typeof value)
    ? (value as Value)
    : new Unknown(`the property "${name}" is not a text or a number`);
}

const xmlTextOf = (nodes: readonly XmlNode[]): string =>
  nodes.map((node) => (isXmlText(node) ? node[TEXT_KEY] : xmlTextOf(getChildren(node)))).join("");

/** What each operator does with its two operands. */
const OPERATORS = {
  Add: (a: number, b: number) => a + b,
  Sub: (a: number, b: number) => a - b,
  Mul: (a: number, b: number) => a * b,
  Div: (a: number, b: number) => a / b,
};

function calculated(kind: keyof typeof OPERATORS, operands: readonly Value[]): Value {
  const [a = null, b = null] = operands.map(numberOf);
  if (isUnknown(a) || isUnknown(b)) {
    return isUnknown(a) ? a : b;
  }
  if (a === null || b === null) {
    return null;
  }
  return kind === "Div" && b === 0 ? new Unknown("a division by zero") : OPERATORS[kind](a, b);
}

/** The value of `expression` for the feature in `scope`. */
export function evaluated(expression: Expression, scope: Scope): Value {
  switch (expression.kind) {
    case "Literal":
      return xmlTextOf(expression.content ?? []);
    case "PropertyName":
      return propertyOf(expression.value?.trim() ?? "", scope);
    case "Add":
    case "Sub":
    case "Mul":
    case "Div":
      return calculated(
        expression.kind,
        expression.expression.map((operand) => evaluated(operand, scope)),
      );
    case "Function": {
      const args = (expression.expression ?? []).map((arg) => evaluated(arg, scope));
      return called(expression.name, args, scope);
    }
    case "InterpolationPoint":
    case "MapItem":
      return new Unknown(`a "${expression.kind}" is not in a function`);
    default:
      return called110(expression, (parameter) => valueOf(parameter, scope));
  }
}

function evaluatedCql(cql: string, scope: Scope): Value {
  const expression = parsedCql(cql);
  return expression === undefined
    ? new Unknown(`the expression "${cql}" cannot be read`)
    : evaluated(expression, scope);
}

/** The pieces of `text`, of which spaces and line ends are as in XML that is written over lines. */
const valuesOfText = (text: string, scope: Scope): readonly Value[] =>
  textParts(text).map((part) =>
    typeof part === "string" ? part.replaceAll(/\s+/g, " ") : evaluatedCql(part.cql, scope),
  );

/**
 * The value of `text`, which can have expressions of GeoServer in it. One without anything around it keeps
 * its type.
 */
export const valueOfText = (text: string, scope: Scope): Value => joined(valuesOfText(text, scope));

/** The value of `parameter`, which is text and expressions, or no value when there is none. */
export const valueOf = (parameter: Parameter | undefined, scope: Scope): Value =>
  joined(
    (parameter?.content ?? []).flatMap((part) =>
      typeof part === "string" ? valuesOfText(part, scope) : [evaluated(part, scope)],
    ),
  );

function joined(values: readonly Value[]): Value {
  const unknown = values.find(isUnknown);
  if (unknown !== undefined) {
    return unknown;
  }
  const known = values.filter(isKnown);
  const [first = null, ...others] = known.filter(
    (value) => typeof value !== "string" || value.trim() !== "",
  );
  return others.length === 0 && typeof first !== "string"
    ? first
    : known.map(textOf).join("").trim();
}
