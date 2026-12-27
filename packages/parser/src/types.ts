/** Shared public types of @sld-ts/parser. */
import type { StyledLayerDescriptor as Sld100 } from "@sld-ts/sld100";
import type {
  CoverageStyle,
  FeatureTypeStyle,
  LineSymbolizer,
  PointSymbolizer,
  PolygonSymbolizer,
  RasterSymbolizer,
  StyledLayerDescriptor as Sld110,
  TextSymbolizer,
} from "@sld-ts/sld110";
import type { XmlReadReport } from "@xmlez/adapter";

export type { Sld100, Sld110 };

/** A document of SLD, of either version. `version` tells which. */
export type Sld = Sld100 | Sld110;

/** A document of SE 1.1.0 alone, such as those that an `OnlineResource` leads to. `kind` tells which. */
export type Se =
  | FeatureTypeStyle
  | CoverageStyle
  | LineSymbolizer
  | PolygonSymbolizer
  | PointSymbolizer
  | TextSymbolizer
  | RasterSymbolizer;

/** The options of `parseSld` and `parseSe`. */
export interface ParseOptions {
  /**
   * What happens with content that does not fit the types. `"report"` leaves it out, tells `onReport`
   * and reads on. `"throw"` throws an `XmlDataError` at the first error.
   *
   * With either, an element that the types do not have is left out, and a document that is not XML
   * throws.
   *
   * @defaultValue `"report"`
   */
  readonly errors?: "report" | "throw";
  /**
   * Is called for all that the document has and the result does not. An error that it throws stops the
   * parsing.
   *
   * @defaultValue None: such content is left out without a sign.
   */
  readonly onReport?: (report: XmlReadReport) => void;
}
