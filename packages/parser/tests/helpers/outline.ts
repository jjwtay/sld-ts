import {
  getAttributes,
  getChildren,
  getTagName,
  isXmlText,
  TEXT_KEY,
  type XmlElement,
} from "@xmlez/adapter";
import { saxAdapter } from "@xmlez/adapter-sax";

type Scope = Readonly<Record<string, string>>;

/** Numbers and booleans that mean the same, written the same. */
function valueOf(name: string, text: string): string {
  if (name === "IsDefault") {
    return text === "1" ? "true" : text;
  }
  return /^[+-]?[\d.]+(?:[eE][+-]?\d+)?$/.test(text) ? String(Number(text)) : text;
}

/** `element` and all in it, with namespaces instead of prefixes, and without spaces between elements. */
function linesOf(element: XmlElement, outer: Scope, indent: string): readonly string[] {
  const attributes = Object.entries(getAttributes(element));
  const scope = {
    ...outer,
    ...Object.fromEntries(attributes.filter(([key]) => key.startsWith("xmlns"))),
  };
  const [name = "", prefix] = getTagName(element).split(":").toReversed();
  const own = attributes
    .filter(([key]) => !key.startsWith("xmlns"))
    .map(([key, value]) => ` ${key}=${valueOf(key, value)}`)
    .toSorted();
  const children = getChildren(element).flatMap((child) => {
    if (!isXmlText(child)) {
      return linesOf(child, scope, `${indent}  `);
    }
    const text = String(child[TEXT_KEY]).trim();
    return text === "" ? [] : [`${indent}  "${valueOf(name, text)}"`];
  });
  return [
    `${indent}{${scope[prefix === undefined ? "xmlns" : `xmlns:${prefix}`] ?? ""}}${name}${own.join("")}`,
    ...children,
  ];
}

/** What `xml` says, as lines to compare. */
export const outlineOf = (xml: string): readonly string[] =>
  linesOf(saxAdapter.parse(xml)[0], {}, "");
