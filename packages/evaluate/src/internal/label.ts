import type { FontStyle, LinePlacement, PointPlacement, TextDrawing } from "../types.js";
import { anchorOf, displacementOf, fillOf, graphicOf } from "./paint.js";
import type { TextSymbolizer, WithCss } from "./parts.js";
import { cssOf, type Reader } from "./reader.js";

/** Where a label is that does not tell, which is the one default that differs between the versions. */
const LABEL_ANCHORS = { "1.0.0": [0, 0.5], "1.1.0": [0.5, 0.5] } as const;

function fontOf(font: WithCss | undefined, reader: Reader): FontStyle {
  const [style] = cssOf(font, "font-style");
  return {
    families: cssOf(font, "font-family").flatMap((family) =>
      reader.text("font-family", family, []),
    ),
    size: reader.number("font-size", cssOf(font, "font-size")[0], 10),
    style: reader.word("font-style", style, ["normal", "italic", "oblique"], "normal"),
    weight: reader.text("font-weight", cssOf(font, "font-weight")[0], "normal"),
  };
}

function placementOf(
  placement: TextSymbolizer["LabelPlacement"],
  reader: Reader,
): PointPlacement | LinePlacement {
  const { PointPlacement: point, LinePlacement: line } = placement ?? {};
  if (line !== undefined) {
    return {
      kind: "line",
      offset: reader.number("PerpendicularOffset", line.PerpendicularOffset, 0),
      repeated: line.IsRepeated ?? false,
      gap: reader.number("Gap", line.Gap, 0),
      initialGap: reader.number("InitialGap", line.InitialGap, 0),
      aligned: line.IsAligned ?? true,
    };
  }
  return {
    kind: "point",
    anchor: anchorOf(point?.AnchorPoint, LABEL_ANCHORS[reader.scope.version], reader),
    displacement: displacementOf(point?.Displacement, reader),
    rotation: reader.number("Rotation", point?.Rotation, 0),
  };
}

/** The label of `symbolizer`, unless it has no text. */
export function labelOf(
  symbolizer: TextSymbolizer,
  reader: Reader,
): Omit<TextDrawing, "pass" | "rule" | "unit" | "options"> | undefined {
  const { Label, Font, LabelPlacement, Halo, Fill, Graphic, Priority } = symbolizer;
  const text = reader.text("Label", Label, "");
  if (text === "") {
    return undefined;
  }
  const priority = reader.number("Priority", Priority, undefined);
  return {
    kind: "text",
    text,
    font: fontOf(Font, reader),
    fill: fillOf(Fill, reader, "#000000"),
    ...(Halo !== undefined && {
      halo: {
        radius: reader.number("Radius", Halo.Radius, 1),
        fill: fillOf(Halo.Fill, reader, "#ffffff"),
      },
    }),
    placement: placementOf(LabelPlacement, reader),
    ...(Graphic !== undefined && { graphic: graphicOf(Graphic, reader) }),
    ...(priority !== undefined && { priority }),
  };
}
