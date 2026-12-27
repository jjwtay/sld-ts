import {
  getAttributes,
  getTagName,
  type XmlAdapter,
  type XmlDocument,
  type XmlElement,
} from "@xmlez/adapter";

/** The name of the element of a document. */
export interface RootName {
  /** Without the prefix. */
  readonly name: string;
  /** `undefined` when it has none. */
  readonly namespace: string | undefined;
}

export function rootNameOf(root: XmlElement): RootName {
  const [name = "", prefix] = getTagName(root).split(":").toReversed();
  return {
    name,
    namespace: getAttributes(root)[prefix === undefined ? "xmlns" : `xmlns:${prefix}`],
  };
}

/** An adapter for a generated parser, which parses the text itself, that gives a document parsed before. */
export const parsedAdapter = (document: XmlDocument, { serialize }: XmlAdapter): XmlAdapter => ({
  parse: () => document,
  serialize,
});
