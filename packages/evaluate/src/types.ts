/** Shared public types of @sld-ts/evaluate. */
import type { UserStyle as UserStyle100 } from "@sld-ts/sld100";
import type { UserStyle as UserStyle110 } from "@sld-ts/sld110";

/** A style of a layer, of either version of SLD. */
export type Style = UserStyle100 | UserStyle110;

/** The feature to draw. A feature of GeoJSON is one. */
export interface StyledFeature {
  /** For the rules that name features. */
  readonly id?: string | number | undefined;
  /** For the functions that depend on the type of the geometry. */
  readonly geometry?: { readonly type: string } | null;
  readonly properties: Readonly<Record<string, unknown>> | null;
}

/** The cause why something is not drawn, or not as the style wants. */
export interface DrawReport {
  /** The place of the `FeatureTypeStyle` in the style, from 0. */
  readonly pass: number;
  /** The place of the rule in the `FeatureTypeStyle`, from 0. There is none when it is about all of it. */
  readonly rule?: number;
  readonly message: string;
}

/** What a drawing depends on besides the style and the feature. */
export interface DrawOptions {
  /**
   * The denominator of the scale of the map, such as 50000, for pixels of 0.28 mm as in WMS.
   *
   * @defaultValue None: the rules of all scales are used.
   */
  readonly scale?: number;
  /**
   * The name of the type of the feature, for styles that are for several types. A prefix does not matter.
   *
   * @defaultValue None: the rules for all types are used.
   */
  readonly typeName?: string;
  /** The values for the function `env` of GeoServer, by their name. */
  readonly env?: Readonly<Record<string, string | number | boolean>>;
  /** The value for the function `language` of GeoServer, such as `en`. */
  readonly language?: string;
  /**
   * Is called for what cannot be worked out, such as a function that is not known.
   *
   * @defaultValue None: such rules are not applied, and such values are those of the standard, without a sign.
   */
  readonly onReport?: (report: DrawReport) => void;
}

/** To the right and up, in the unit of the drawing. */
export type Offset = readonly [right: number, up: number];

/** The point of a symbol or label that is at the position, from 0 to 1, from the left and from the bottom. */
export type Anchor = readonly [x: number, y: number];

/** The shape of a mark. */
export interface MarkSymbol {
  readonly kind: "mark";
  /** Such as `square`, `circle`, `triangle`, `star`, `cross` and `x`, or one of a server, such as `shape://slash`. */
  readonly name: string;
  /** Where the shape is, when it is in a file, such as a font. */
  readonly url?: string;
  /** Which shape of the file it is. */
  readonly index?: number;
  /** None when it is not filled. */
  readonly fill?: FillStyle;
  /** None when it has no edge. */
  readonly stroke?: StrokeStyle;
}

/** An image that is in a file. */
export interface ImageSymbol {
  readonly kind: "image";
  /** As the style has it, so it can be relative, or a file of the server that cannot be reached. */
  readonly url: string;
  /** Its media type, such as `image/png`. */
  readonly format: string;
}

/** A symbol for a point, or one that is repeated in a fill or along a line. */
export interface GraphicStyle {
  /** The first that can be shown is the one to draw. */
  readonly symbols: readonly (MarkSymbol | ImageSymbol)[];
  /** The height. Without it, an image has its own size, or 16 pixels when it has none, as an SVG can. */
  readonly size?: number;
  /** From 0 to 1. */
  readonly opacity: number;
  /** In degrees, clockwise. */
  readonly rotation: number;
  readonly anchor: Anchor;
  readonly displacement: Offset;
}

/** A symbol that is repeated along a line. */
export interface LineGraphicStyle extends GraphicStyle {
  /** The space between two symbols. */
  readonly gap: number;
  /** The space before the first. */
  readonly initialGap: number;
}

export interface FillStyle {
  /** For CSS. It is `#rrggbb`, unless the style has something else than the standard allows. */
  readonly color: string;
  /** From 0 to 1. */
  readonly opacity: number;
  /** Is repeated instead of the color, when there is one. */
  readonly graphic?: GraphicStyle;
}

export interface StrokeStyle {
  /** For CSS. It is `#rrggbb`, unless the style has something else than the standard allows. */
  readonly color: string;
  /** From 0 to 1. */
  readonly opacity: number;
  readonly width: number;
  readonly lineJoin: "miter" | "round" | "bevel";
  readonly lineCap: "butt" | "round" | "square";
  /** The lengths of dashes and gaps, or none for a solid line. */
  readonly dashes: readonly number[];
  readonly dashOffset: number;
  /** Is repeated along the line instead of the color, when there is one. */
  readonly graphic?: LineGraphicStyle;
}

export interface FontStyle {
  /** The first that is there is used. None leaves the choice to the map. */
  readonly families: readonly string[];
  readonly size: number;
  readonly style: "normal" | "italic" | "oblique";
  /** Such as `normal` and `bold`. */
  readonly weight: string;
}

/** A label at a point. */
export interface PointPlacement {
  readonly kind: "point";
  readonly anchor: Anchor;
  readonly displacement: Offset;
  /** In degrees, clockwise. */
  readonly rotation: number;
}

/** A label along a line. */
export interface LinePlacement {
  readonly kind: "line";
  /** The distance to the line. It is above it when positive. */
  readonly offset: number;
  /** Whether it is repeated, with `gap` between. */
  readonly repeated: boolean;
  readonly gap: number;
  readonly initialGap: number;
  /** Whether it follows the line, or else is horizontal. */
  readonly aligned: boolean;
}

/** What of the feature is drawn, when the style tells. */
export interface DrawnGeometry {
  /** The property with the geometry. */
  readonly property?: string;
  /** What is made of it, such as `centroid` or `startPoint`. The application has to do it. */
  readonly function?: string;
  /** The other arguments of the function. */
  readonly arguments?: readonly (string | number | boolean | null)[];
}

interface Drawn {
  /**
   * The place of the `FeatureTypeStyle` in the style, from 0. All features are drawn with one before any
   * is with the next. This is how a road has a border that does not cross other roads.
   */
  readonly pass: number;
  /** The place of the rule in the `FeatureTypeStyle`, from 0. */
  readonly rule: number;
  /** The unit of all lengths but the size of a font. Metres and feet are on the ground. */
  readonly unit: "pixel" | "metre" | "foot";
  /** The options of GeoServer, by their name, such as `autoWrap`. */
  readonly options: Readonly<Record<string, string>>;
  /** None is the geometry of the feature. */
  readonly geometry?: DrawnGeometry;
}

export interface LineDrawing extends Drawn {
  readonly kind: "line";
  readonly stroke: StrokeStyle;
  /** The distance to the line, to its left when positive. */
  readonly offset: number;
}

export interface PolygonDrawing extends Drawn {
  readonly kind: "polygon";
  /** None when it is not filled. */
  readonly fill?: FillStyle;
  /** None when it has no edge. */
  readonly stroke?: StrokeStyle;
  /** How much larger it is on each side. */
  readonly offset: number;
  readonly displacement: Offset;
}

export interface PointDrawing extends Drawn {
  readonly kind: "point";
  readonly graphic: GraphicStyle;
}

export interface TextDrawing extends Drawn {
  readonly kind: "text";
  readonly text: string;
  readonly font: FontStyle;
  readonly fill: FillStyle;
  readonly halo?: { readonly radius: number; readonly fill: FillStyle };
  readonly placement: PointPlacement | LinePlacement;
  /** The symbol behind the text, an addition of GeoServer. */
  readonly graphic?: GraphicStyle;
  /** Labels with a higher one are placed first, an addition of GeoServer. */
  readonly priority?: number;
}

/** What is drawn for a feature by one symbolizer. `kind` tells what it is. */
export type Drawing = LineDrawing | PolygonDrawing | PointDrawing | TextDrawing;
