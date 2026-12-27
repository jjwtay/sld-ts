import type { Drawing, DrawnGeometry } from "../types.js";
import { evaluated } from "./expression.js";
import { labelOf } from "./label.js";
import { displacementOf, fillOf, graphicOf, strokeOf } from "./paint.js";
import type { LineSymbolizer, Symbolizer } from "./parts.js";
import type { Reader } from "./reader.js";
import { isUnknown } from "./unknown.js";

type Geometry = NonNullable<LineSymbolizer["Geometry"]>;

function geometryOf({ PropertyName, Function }: Geometry, reader: Reader): DrawnGeometry {
  if (Function === undefined) {
    return PropertyName?.value === undefined ? {} : { property: PropertyName.value.trim() };
  }
  const { name, expression = [] } = Function;
  const property = expression.find((argument) => argument.kind === "PropertyName");
  const values = expression.flatMap((argument) => {
    const value = argument === property ? undefined : evaluated(argument, reader.scope);
    if (isUnknown(value)) {
      reader.report(`Geometry: ${value.cause}`);
    }
    return value === undefined || isUnknown(value) ? [] : [value];
  });
  return {
    ...(property?.value !== undefined && { property: property.value.trim() }),
    function: name,
    ...(values.length > 0 && { arguments: values }),
  };
}

/** The unit with the name at the end of `uom`, which is an address in the standard. */
function unitOf(uom: string | undefined, reader: Reader): Drawing["unit"] {
  const name = uom?.split("/").at(-1)?.toLowerCase() ?? "pixel";
  const unit = (["pixel", "metre", "foot"] as const).find((each) => each === name);
  if (unit === undefined) {
    reader.report(`the unit "${uom}" is not known`);
  }
  return unit ?? "pixel";
}

type Shape<D = Drawing> = D extends Drawing
  ? Omit<D, "pass" | "rule" | "unit" | "options" | "geometry">
  : never;

/** What `symbolizer` draws, or `undefined` when that is nothing. */
function shapeOf(symbolizer: Symbolizer, reader: Reader): Shape | undefined {
  switch (symbolizer.kind) {
    case "LineSymbolizer": {
      const { Stroke, PerpendicularOffset } = symbolizer;
      return (
        Stroke && {
          kind: "line",
          stroke: strokeOf(Stroke, reader),
          offset: reader.number("PerpendicularOffset", PerpendicularOffset, 0),
        }
      );
    }
    case "PolygonSymbolizer": {
      const { Fill, Stroke, PerpendicularOffset, Displacement } = symbolizer;
      if (Fill === undefined && Stroke === undefined) {
        return undefined;
      }
      return {
        kind: "polygon",
        ...(Fill !== undefined && { fill: fillOf(Fill, reader) }),
        ...(Stroke !== undefined && { stroke: strokeOf(Stroke, reader) }),
        offset: reader.number("PerpendicularOffset", PerpendicularOffset, 0),
        displacement: displacementOf(Displacement, reader),
      };
    }
    case "PointSymbolizer":
      return (
        symbolizer.Graphic && { kind: "point", graphic: graphicOf(symbolizer.Graphic, reader) }
      );
    case "TextSymbolizer":
      return labelOf(symbolizer, reader);
    case "RasterSymbolizer":
      return undefined;
  }
}

/** The drawing of `symbolizer` in the rule at the place `at`, or `undefined` when it draws nothing. */
export function drawingOf(
  symbolizer: Symbolizer,
  at: Pick<Drawing, "pass" | "rule">,
  reader: Reader,
): Drawing | undefined {
  const shape = shapeOf(symbolizer, reader);
  if (shape === undefined || symbolizer.kind === "RasterSymbolizer") {
    return undefined;
  }
  const { uom, Geometry, VendorOption = [] } = symbolizer;
  const options = VendorOption.map((option) => [option.name, reader.text(option.name, option, "")]);
  return {
    ...shape,
    ...at,
    unit: unitOf(uom, reader),
    options: Object.fromEntries(options),
    ...(Geometry !== undefined && { geometry: geometryOf(Geometry, reader) }),
  };
}
