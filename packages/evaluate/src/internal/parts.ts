/** What the parts of both versions of SLD have in common. The types of each version fit these. */
import type { FilterType as Filter100 } from "@sld-ts/sld100";
import type * as sld110 from "@sld-ts/sld110";

export type Parameter = sld110.ParameterValueType;
/** An expression. Those of 1.0.0 are among those of 1.1.0. */
export type Expression = Exclude<NonNullable<Parameter["content"]>[number], string>;

export type Filter = Filter100 | sld110.FilterType;

export interface NamedParameter extends Parameter {
  readonly name: string;
}

/** The elements with parameters of CSS, which have another name in 1.1.0. */
export interface WithCss {
  readonly CssParameter?: readonly NamedParameter[];
  readonly SvgParameter?: readonly NamedParameter[];
}

export interface Fill extends WithCss {
  readonly GraphicFill?: { readonly Graphic: Graphic };
}

export interface Stroke extends WithCss {
  readonly GraphicFill?: { readonly Graphic: Graphic };
  readonly GraphicStroke?: {
    readonly Graphic: Graphic;
    readonly InitialGap?: Parameter;
    readonly Gap?: Parameter;
  };
}

export interface Mark {
  readonly kind: "Mark";
  readonly WellKnownName?: string;
  readonly OnlineResource?: { readonly href?: string };
  readonly MarkIndex?: number;
  readonly Fill?: Fill;
  readonly Stroke?: Stroke;
}

export interface ExternalGraphic {
  readonly kind: "ExternalGraphic";
  readonly OnlineResource?: { readonly href?: string };
  readonly InlineContent?: sld110.InlineContentType;
  readonly Format: string;
}

export interface AnchorPoint {
  readonly AnchorPointX: Parameter;
  readonly AnchorPointY: Parameter;
}

export interface Displacement {
  readonly DisplacementX: Parameter;
  readonly DisplacementY: Parameter;
}

export interface Graphic {
  readonly items?: readonly (Mark | ExternalGraphic)[];
  readonly Opacity?: Parameter;
  readonly Size?: Parameter;
  readonly Rotation?: Parameter;
  readonly AnchorPoint?: AnchorPoint;
  readonly Displacement?: Displacement;
}

interface AnySymbolizer {
  readonly uom?: string;
  readonly Geometry?: sld110.GeometryType;
  readonly VendorOption?: readonly NamedParameter[];
}

export interface LineSymbolizer extends AnySymbolizer {
  readonly kind: "LineSymbolizer";
  readonly Stroke?: Stroke;
  readonly PerpendicularOffset?: Parameter;
}

export interface PolygonSymbolizer extends AnySymbolizer {
  readonly kind: "PolygonSymbolizer";
  readonly Fill?: Fill;
  readonly Stroke?: Stroke;
  readonly Displacement?: Displacement;
  readonly PerpendicularOffset?: Parameter;
}

export interface PointSymbolizer extends AnySymbolizer {
  readonly kind: "PointSymbolizer";
  readonly Graphic?: Graphic;
}

export interface TextSymbolizer extends AnySymbolizer {
  readonly kind: "TextSymbolizer";
  readonly Label?: Parameter;
  readonly Font?: WithCss;
  readonly LabelPlacement?: {
    readonly PointPlacement?: {
      readonly AnchorPoint?: AnchorPoint;
      readonly Displacement?: Displacement;
      readonly Rotation?: Parameter;
    };
    readonly LinePlacement?: sld110.LinePlacementType;
  };
  readonly Halo?: { readonly Radius?: Parameter; readonly Fill?: Fill };
  readonly Fill?: Fill;
  readonly Graphic?: Graphic;
  readonly Priority?: Parameter;
}

export type Symbolizer =
  | LineSymbolizer
  | PolygonSymbolizer
  | PointSymbolizer
  | TextSymbolizer
  | { readonly kind: "RasterSymbolizer" };

export interface Rule {
  readonly kind: "Rule";
  readonly Filter?: Filter;
  readonly ElseFilter?: object;
  readonly MinScaleDenominator?: number;
  readonly MaxScaleDenominator?: number;
  readonly Symbolizer: readonly Symbolizer[];
}

/** A `FeatureTypeStyle`. */
export interface Pass {
  readonly FeatureTypeName?: string;
  readonly Transformation?: { readonly Function: { readonly name: string } };
  readonly VendorOption?: readonly NamedParameter[];
  readonly rules: readonly (Rule | { readonly kind: "OnlineResource"; readonly href?: string })[];
}
