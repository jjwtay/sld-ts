import { getTagName, type XmlAdapter, type XmlReadOptions } from "@xmlez/adapter";

import {
  buildCoverageStyle,
  buildFeatureTypeStyle,
  buildLineSymbolizer,
  buildPointSymbolizer,
  buildPolygonSymbolizer,
  buildRasterSymbolizer,
  buildTextSymbolizer,
  parseCoverageStyle,
  parseFeatureTypeStyle,
  parseLineSymbolizer,
  parsePointSymbolizer,
  parsePolygonSymbolizer,
  parseRasterSymbolizer,
  parseTextSymbolizer,
} from "../generated/sld110.xml.js";
import type { ParseOptions, Se } from "../types.js";
import { SE } from "./namespaces.js";
import { NotSldError } from "./not-sld.js";
import { readOptions } from "./read-options.js";
import { parsedAdapter, rootNameOf } from "./root.js";

type Parse = (xml: string, adapter: XmlAdapter, options: XmlReadOptions) => Se;

const PARSERS: ReadonlyMap<string, Parse> = new Map<Se["kind"], Parse>([
  ["FeatureTypeStyle", parseFeatureTypeStyle],
  ["CoverageStyle", parseCoverageStyle],
  ["LineSymbolizer", parseLineSymbolizer],
  ["PolygonSymbolizer", parsePolygonSymbolizer],
  ["PointSymbolizer", parsePointSymbolizer],
  ["TextSymbolizer", parseTextSymbolizer],
  ["RasterSymbolizer", parseRasterSymbolizer],
]);

/** Writes the elements of SE without a prefix. */
const WRITE_OPTIONS = { prefixes: { [SE]: "" } };

/**
 * Parses a document of SE 1.1.0 without SLD around it: a `FeatureTypeStyle`, a `CoverageStyle` or a
 * symbolizer.
 *
 * @param xml - The document.
 * @param adapter - Parses the XML, such as `domParserAdapter` from `@xmlez/adapter-domparser`.
 * @param options - What happens with content that cannot be read; see {@link ParseOptions}.
 * @returns The document. Its `kind` tells what it is.
 * @throws {@link NotSldError} when the document is something else, and otherwise as `parseSld`.
 */
export function parseSe(xml: string, adapter: XmlAdapter, options?: ParseOptions): Se {
  const document = adapter.parse(xml);
  const { name, namespace } = rootNameOf(document[0]);
  const parse = namespace === SE ? PARSERS.get(name) : undefined;
  if (parse === undefined) {
    throw new NotSldError(getTagName(document[0]), "expected a style or a symbolizer of SE 1.1.0");
  }
  return parse(xml, parsedAdapter(document, adapter), readOptions(options));
}

/**
 * Writes a document of SE 1.1.0 as XML.
 *
 * @param document - The document. It is not checked against the standard.
 * @param adapter - Serializes the XML, such as `domParserAdapter` from `@xmlez/adapter-domparser`.
 * @returns The XML, without an XML declaration.
 */
export function buildSe(document: Se, adapter: XmlAdapter): string {
  switch (document.kind) {
    case "FeatureTypeStyle":
      return buildFeatureTypeStyle(document, adapter, WRITE_OPTIONS);
    case "CoverageStyle":
      return buildCoverageStyle(document, adapter, WRITE_OPTIONS);
    case "LineSymbolizer":
      return buildLineSymbolizer(document, adapter, WRITE_OPTIONS);
    case "PolygonSymbolizer":
      return buildPolygonSymbolizer(document, adapter, WRITE_OPTIONS);
    case "PointSymbolizer":
      return buildPointSymbolizer(document, adapter, WRITE_OPTIONS);
    case "TextSymbolizer":
      return buildTextSymbolizer(document, adapter, WRITE_OPTIONS);
    case "RasterSymbolizer":
      return buildRasterSymbolizer(document, adapter, WRITE_OPTIONS);
  }
}
