/** A very small map: it draws what `@sld-ts/evaluate` and `@sld-ts/legend` give as SVG. */
import {
  type Drawing,
  drawFeature,
  type FillStyle,
  findStyle,
  type GraphicStyle,
  type RasterColors,
  type StrokeStyle,
  type Style,
  type StyledFeature,
  type TextDrawing,
} from "@sld-ts/evaluate";
import { type LegendEntry, legendOf, rasterColor } from "@sld-ts/legend";
import { parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

import { heightAt, type Sample, type SampleFeature } from "./samples.ts";

export const WIDTH = 320;
export const HEIGHT = 220;

/** An entry of the legend. */
export interface Swatch {
  readonly svg: string;
  readonly title: string;
}

/** What the page shows for a style. */
export interface Result {
  readonly map: string;
  readonly legend: readonly Swatch[];
  readonly reports: readonly string[];
}

type Position = readonly [x: number, y: number];

/** `value` as text for SVG: what a reader types into the page ends up here. */
const escaped = (value: string | number): string =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const attributes = (values: Readonly<Record<string, string | number>>): string =>
  Object.entries(values)
    .map(([name, value]) => ` ${name}="${escaped(value)}"`)
    .join("");

const fillOf = (fill: FillStyle | undefined) =>
  fill === undefined ? { fill: "none" } : { fill: fill.color, "fill-opacity": fill.opacity };

const strokeOf = (stroke: StrokeStyle | undefined): Readonly<Record<string, string | number>> =>
  stroke === undefined
    ? {}
    : {
        stroke: stroke.color,
        "stroke-opacity": stroke.opacity,
        "stroke-width": stroke.width,
        "stroke-linejoin": stroke.lineJoin,
        "stroke-linecap": stroke.lineCap,
        "stroke-dasharray": stroke.dashes.join(" "),
        "stroke-dashoffset": stroke.dashOffset,
      };

/** The outlines of the marks of the standard, in a square from -1 to 1. */
const MARKS: Readonly<Record<string, readonly Position[]>> = {
  square: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ],
  triangle: [
    [0, -1],
    [1, 1],
    [-1, 1],
  ],
  star: Array.from({ length: 10 }, (_, i): Position => {
    const [angle, radius] = [(i * Math.PI) / 5, i % 2 === 0 ? 1 : 0.4];
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
  }),
  cross: [
    [-0.3, -1],
    [0.3, -1],
    [0.3, -0.3],
    [1, -0.3],
    [1, 0.3],
    [0.3, 0.3],
    [0.3, 1],
    [-0.3, 1],
    [-0.3, 0.3],
    [-1, 0.3],
    [-1, -0.3],
    [-0.3, -0.3],
  ],
};

function graphicAt([x, y]: Position, graphic: GraphicStyle): string {
  const [symbol] = graphic.symbols;
  if (symbol?.kind !== "mark") {
    return "";
  }
  const radius = (graphic.size ?? 6) / 2;
  const [right, up] = graphic.displacement;
  const paint = attributes({
    ...fillOf(symbol.fill),
    ...strokeOf(symbol.stroke),
    opacity: graphic.opacity,
    transform: `translate(${x + right} ${y - up}) rotate(${graphic.rotation})`,
  });
  const outline = MARKS[symbol.name === "x" ? "cross" : symbol.name];
  if (symbol.name === "circle" || outline === undefined) {
    return `<circle r="${radius}"${paint}/>`;
  }
  const points = outline.map((position) => position.map((value) => value * radius).join());
  return `<polygon points="${points.join(" ")}"${paint}/>`;
}

function textAt([x, y]: Position, { text, font, fill, halo, placement }: TextDrawing): string {
  const point = placement.kind === "point" ? placement : undefined;
  const [right, up] = point?.displacement ?? [0, 0];
  const [anchorX, anchorY] = point?.anchor ?? [0.5, 0.5];
  const common = {
    x: x + right,
    // An anchor is from the bottom of the text.
    y: y - up + (anchorY - 0.5) * font.size,
    "font-size": font.size,
    "font-weight": font.weight,
    "font-style": font.style,
    "text-anchor": anchorX < 0.25 ? "start" : anchorX > 0.75 ? "end" : "middle",
    "dominant-baseline": "central",
  };
  const outline =
    halo === undefined
      ? ""
      : `<text${attributes({ ...common, fill: "none", stroke: halo.fill.color, "stroke-width": halo.radius * 2, "stroke-linejoin": "round" })}>${escaped(text)}</text>`;
  return `${outline}<text${attributes({ ...common, ...fillOf(fill) })}>${escaped(text)}</text>`;
}

const middleOf = (positions: readonly Position[]): Position => {
  const sum = (axis: 0 | 1): number =>
    positions.reduce((total, position) => total + position[axis], 0) / positions.length;
  return [sum(0), sum(1)];
};

function drawn(drawing: Drawing, positions: readonly Position[]): string {
  const points = positions.map((position) => position.join()).join(" ");
  switch (drawing.kind) {
    case "line":
      return `<polyline points="${points}" fill="none"${attributes(strokeOf(drawing.stroke))}/>`;
    case "polygon":
      return `<polygon points="${points}"${attributes({ ...fillOf(drawing.fill), ...strokeOf(drawing.stroke) })}/>`;
    case "point":
      return graphicAt(middleOf(positions), drawing.graphic);
    case "text":
      return textAt(middleOf(positions), drawing);
  }
}

const styled = ({ geometry, properties }: SampleFeature): StyledFeature => ({
  geometry,
  properties,
});

/** All features, pass by pass, and the labels on top. */
function mapOf(
  style: Style,
  features: readonly SampleFeature[],
  report: (text: string) => void,
): string {
  const all = features.flatMap((feature) =>
    drawFeature(style, styled(feature), { onReport: ({ message }) => report(message) }).map(
      (drawing) => ({ drawing, positions: feature.geometry.positions }),
    ),
  );
  const isText = ({ drawing }: (typeof all)[number]): number => Number(drawing.kind === "text");
  return all
    .toSorted((a, b) => isText(a) - isText(b) || a.drawing.pass - b.drawing.pass)
    .map(({ drawing, positions }) => drawn(drawing, positions))
    .join("");
}

const CELL = 5;

function heightsOf(colors: RasterColors): string {
  const cells: string[] = [];
  for (let y = 0; y < HEIGHT; y += CELL) {
    for (let x = 0; x < WIDTH; x += CELL) {
      const found = rasterColor(colors, heightAt(x + CELL / 2, y + CELL / 2));
      if (found !== undefined) {
        cells.push(
          // Slightly larger, so that there is no gap between two of them.
          `<rect${attributes({ x, y, width: CELL + 0.5, height: CELL + 0.5, fill: found.color, "fill-opacity": found.opacity })}/>`,
        );
      }
    }
  }
  return cells.join("");
}

const SHAPES: Readonly<Record<"line" | "polygon" | "point", readonly Position[]>> = {
  line: [
    [4, 18],
    [16, 8],
    [28, 18],
    [40, 8],
  ],
  polygon: [
    [4, 4],
    [40, 4],
    [40, 22],
    [4, 22],
  ],
  point: [[22, 13]],
};

const image = (content: string, width: number, height: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${content}</svg>`;

function swatchesOf({ title, name, drawings, rasters }: LegendEntry): readonly Swatch[] {
  const colors = rasters.flatMap((raster) => raster.colors?.entries ?? []);
  return [
    ...(drawings.length === 0
      ? []
      : [
          {
            title: title ?? name ?? "",
            svg: image(
              drawings
                .map((each) => drawn(each, SHAPES[each.kind as keyof typeof SHAPES]))
                .join(""),
              44,
              26,
            ),
          },
        ]),
    ...colors.map(({ color, opacity, label }) => ({
      title: label ?? "",
      svg: image(
        `<rect${attributes({ x: 4, y: 4, width: 36, height: 18, fill: color, "fill-opacity": opacity, stroke: "#777777" })}/>`,
        44,
        26,
      ),
    })),
  ];
}

/** Draws the features of `sample` with the style `xml`. An error in it is one of the `reports`. */
export function draw({ features }: Sample, xml: string): Result {
  const reports = new Set<string>();
  const report = (text: string) => void reports.add(text);
  try {
    const sld = parseSld(xml, saxAdapter, { onReport: ({ message }) => report(message) });
    const style = findStyle(sld);
    if (style === undefined) {
      return { map: "", legend: [], reports: ["There is no style."] };
    }
    const example = features?.at(-2);
    const entries = legendOf(style, {
      ...(example && { example: styled(example) }),
      onReport: ({ message }) => report(message),
    });
    const colors = entries.flatMap(({ rasters }) => rasters)[0]?.colors;
    const map =
      features !== undefined
        ? mapOf(style, features, report)
        : colors === undefined
          ? ""
          : heightsOf(colors);
    return {
      map: image(map, WIDTH, HEIGHT),
      legend: entries.flatMap(swatchesOf),
      reports: [...reports],
    };
  } catch (error) {
    return { map: "", legend: [], reports: [String(error)] };
  }
}
