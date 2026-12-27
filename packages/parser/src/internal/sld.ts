import { getAttributes, type XmlAdapter } from "@xmlez/adapter";

import {
  buildStyledLayerDescriptor as build100,
  parseStyledLayerDescriptor as parse100,
} from "../generated/sld100.xml.js";
import {
  buildStyledLayerDescriptor as build110,
  parseStyledLayerDescriptor as parse110,
} from "../generated/sld110.xml.js";
import type { ParseOptions, Sld } from "../types.js";
import { withDefaultStyles } from "./default-style.js";
import { SLD } from "./namespaces.js";
import { readOptions } from "./read-options.js";
import { parsedAdapter } from "./root.js";
import { versionOf, withVersion } from "./version.js";

/** Writes the elements of SLD without a prefix. */
const WRITE_OPTIONS = { prefixes: { [SLD]: "" } };

/**
 * Parses a style: SLD 1.0.0, or SLD 1.1.0 with SE 1.1.0. The elements that GeoServer and MapServer add
 * are read too.
 *
 * @param xml - The document, such as the answer to `GetStyles` of a WMS.
 * @param adapter - Parses the XML, such as `domParserAdapter` from `@xmlez/adapter-domparser`.
 * @param options - What happens with content that cannot be read; see {@link ParseOptions}.
 * @returns The document, with the types of its version. A version that is missing or written otherwise,
 * such as `1.0`, is reported, and is the nearest one in the result.
 * @throws {@link NotSldError} when the document is something else; with `errors: "throw"` also
 * `XmlDataError` from `@xmlez/adapter` when content does not fit the types; and what the adapter throws
 * when `xml` is not well-formed.
 *
 * @example
 * ```ts
 * import { parseSld } from "@sld-ts/parser";
 * import { domParserAdapter } from "@xmlez/adapter-domparser";
 *
 * const { version, items = [] } = parseSld(xml, domParserAdapter);
 * items.map(({ Name }) => Name); // ["roads"]
 * ```
 */
export function parseSld(xml: string, adapter: XmlAdapter, options: ParseOptions = {}): Sld {
  const [root] = adapter.parse(xml);
  const [written, version] = [getAttributes(root)["version"], versionOf(root)];
  const isMended = written !== version && options.errors !== "throw";
  if (isMended) {
    options.onReport?.({
      reason: "invalid",
      path: "/StyledLayerDescriptor/@version",
      message: `${written === undefined ? "is missing" : `"${written}"`}, read as ${version}`,
    });
  }
  const mended = isMended ? withVersion(root, version) : root;
  return version === "1.0.0"
    ? parse100(xml, parsedAdapter([mended], adapter), readOptions(options))
    : parse110(xml, parsedAdapter([withDefaultStyles(mended)], adapter), readOptions(options));
}

/**
 * Writes a style as XML.
 *
 * @param sld - The document. Its `version` tells how it is written. It is not checked against the
 * standard.
 * @param adapter - Serializes the XML, such as `domParserAdapter` from `@xmlez/adapter-domparser`.
 * @returns The XML, without an XML declaration.
 */
export function buildSld(sld: Sld, adapter: XmlAdapter): string {
  return sld.version === "1.0.0"
    ? build100(sld, adapter, WRITE_OPTIONS)
    : build110(sld, adapter, WRITE_OPTIONS);
}
