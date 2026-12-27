import { isXmlText, TEXT_KEY } from "@xmlez/adapter";

import type {
  Anchor,
  FillStyle,
  GraphicStyle,
  ImageSymbol,
  LineGraphicStyle,
  MarkSymbol,
  Offset,
  StrokeStyle,
} from "../types.js";
import type {
  AnchorPoint,
  Displacement,
  ExternalGraphic,
  Fill,
  Graphic,
  Mark,
  Stroke,
} from "./parts.js";
import { cssOf, type Reader } from "./reader.js";

const GRAY = "#808080";
const BLACK = "#000000";
/** The size of a mark that has none, in SE 1.1.0. */
const MARK_SIZE = 6;

export function anchorOf(point: AnchorPoint | undefined, [x, y]: Anchor, reader: Reader): Anchor {
  return [
    reader.number("AnchorPointX", point?.AnchorPointX, x),
    reader.number("AnchorPointY", point?.AnchorPointY, y),
  ];
}

export function displacementOf(displacement: Displacement | undefined, reader: Reader): Offset {
  return [
    reader.number("DisplacementX", displacement?.DisplacementX, 0),
    reader.number("DisplacementY", displacement?.DisplacementY, 0),
  ];
}

export function fillOf(fill: Fill | undefined, reader: Reader, color = GRAY): FillStyle {
  const graphic = fill?.GraphicFill?.Graphic;
  return {
    color: reader.color("fill", cssOf(fill, "fill")[0], color),
    opacity: reader.number("fill-opacity", cssOf(fill, "fill-opacity")[0], 1),
    ...(graphic !== undefined && { graphic: graphicOf(graphic, reader) }),
  };
}

function lineGraphicOf(
  { GraphicStroke, GraphicFill }: Stroke,
  reader: Reader,
): LineGraphicStyle | undefined {
  if (GraphicFill !== undefined) {
    reader.report("a stroke that is filled with a symbol is not known");
  }
  return (
    GraphicStroke && {
      ...graphicOf(GraphicStroke.Graphic, reader),
      gap: reader.number("Gap", GraphicStroke.Gap, 0),
      initialGap: reader.number("InitialGap", GraphicStroke.InitialGap, 0),
    }
  );
}

export function strokeOf(stroke: Stroke, reader: Reader): StrokeStyle {
  const [join] = cssOf(stroke, "stroke-linejoin");
  const lineJoin = reader.word(
    "stroke-linejoin",
    join,
    ["miter", "mitre", "round", "bevel"],
    "miter",
  );
  const [cap] = cssOf(stroke, "stroke-linecap");
  const graphic = lineGraphicOf(stroke, reader);
  return {
    color: reader.color("stroke", cssOf(stroke, "stroke")[0], BLACK),
    opacity: reader.number("stroke-opacity", cssOf(stroke, "stroke-opacity")[0], 1),
    width: reader.number("stroke-width", cssOf(stroke, "stroke-width")[0], 1),
    // The standard has both.
    lineJoin: lineJoin === "mitre" ? "miter" : lineJoin,
    lineCap: reader.word("stroke-linecap", cap, ["butt", "round", "square"], "butt"),
    dashes: reader.numbers("stroke-dasharray", cssOf(stroke, "stroke-dasharray")[0]),
    dashOffset: reader.number("stroke-dashoffset", cssOf(stroke, "stroke-dashoffset")[0], 0),
    ...(graphic !== undefined && { graphic }),
  };
}

function markOf(mark: Mark, reader: Reader): MarkSymbol {
  const { WellKnownName, OnlineResource, MarkIndex, Fill, Stroke } = mark;
  const url = OnlineResource?.href && reader.plain("Mark", OnlineResource.href);
  return {
    kind: "mark",
    name: (WellKnownName && reader.plain("WellKnownName", WellKnownName)) || "square",
    ...(url && { url }),
    ...(MarkIndex !== undefined && { index: MarkIndex }),
    ...(Fill !== undefined && { fill: fillOf(Fill, reader) }),
    ...(Stroke !== undefined && { stroke: strokeOf(Stroke, reader) }),
  };
}

function imageOf(image: ExternalGraphic, reader: Reader): ImageSymbol | undefined {
  const { OnlineResource, InlineContent, Format } = image;
  const format = Format.trim();
  if (InlineContent?.encoding === "base64") {
    const text = (InlineContent.content ?? [])
      .map((node) => (isXmlText(node) ? node[TEXT_KEY] : ""))
      .join("");
    return {
      kind: "image",
      url: `data:${format};base64,${text.replaceAll(/\s/g, "")}`,
      format,
    };
  }
  const url = OnlineResource?.href && reader.plain("ExternalGraphic", OnlineResource.href);
  if (!url) {
    reader.report("an image has no address, or is XML in the style, which is not known");
    return undefined;
  }
  return { kind: "image", url, format };
}

/** The symbol of the standard for a graphic that has none. */
const SQUARE: MarkSymbol = {
  kind: "mark",
  name: "square",
  fill: { color: GRAY, opacity: 1 },
  stroke: {
    color: BLACK,
    opacity: 1,
    width: 1,
    lineJoin: "miter",
    lineCap: "butt",
    dashes: [],
    dashOffset: 0,
  },
};

export function graphicOf(graphic: Graphic, reader: Reader): GraphicStyle {
  const { items = [], Opacity, Size, Rotation, AnchorPoint, Displacement } = graphic;
  const found = items.flatMap(
    (item) => (item.kind === "Mark" ? markOf(item, reader) : imageOf(item, reader)) ?? [],
  );
  const symbols = found.length === 0 ? [SQUARE] : found;
  const size = reader.number("Size", Size, symbols[0]?.kind === "image" ? undefined : MARK_SIZE);
  return {
    symbols,
    ...(size !== undefined && { size }),
    opacity: reader.number("Opacity", Opacity, 1),
    rotation: reader.number("Rotation", Rotation, 0),
    anchor: anchorOf(AnchorPoint, [0.5, 0.5], reader),
    displacement: displacementOf(Displacement, reader),
  };
}
