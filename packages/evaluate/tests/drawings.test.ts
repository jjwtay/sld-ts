import { describe, expect, expectTypeOf, it } from "vitest";

import type { Drawing, DrawOptions, LineDrawing, StyledFeature } from "../src/index.js";
import { drawnWith, featureOf, VERSIONS } from "./helpers/styles.js";

const css = (name: string, value: string) => `<CssParameter name="${name}">${value}</CssParameter>`;
const property = (name: string) => `<ogc:PropertyName>${name}</ogc:PropertyName>`;
const literal = (value: string) => `<ogc:Literal>${value}</ogc:Literal>`;
const call = (name: string, ...parts: readonly string[]) =>
  `<ogc:Function name="${name}">${parts.join("")}</ogc:Function>`;
const pointAt = (geometry: string) =>
  `<PointSymbolizer><Geometry>${geometry}</Geometry><Graphic><Mark/></Graphic></PointSymbolizer>`;
const lineIn = (unit: string) => `<LineSymbolizer uom="${unit}"><Stroke/></LineSymbolizer>`;
const BLACK = {
  color: "#000000",
  opacity: 1,
  width: 1,
  lineJoin: "miter",
  lineCap: "butt",
  dashes: [],
  dashOffset: 0,
};

describe.each(VERSIONS)("what is drawn with version %s", (_, sldOf) => {
  const drawnOf = (
    symbolizers: string,
    feature: StyledFeature = featureOf({}),
    options?: DrawOptions,
  ) =>
    drawnWith(
      sldOf(`<FeatureTypeStyle><Rule>${symbolizers}</Rule></FeatureTypeStyle>`),
      feature,
      options,
    );
  /** The only drawing, without reports. */
  const only = (
    symbolizer: string,
    properties = {},
    options?: DrawOptions,
  ): Drawing | undefined => {
    const { drawings, reports } = drawnOf(symbolizer, featureOf(properties), options);
    expect(reports).toEqual([]);
    expect(drawings).toHaveLength(1);
    return drawings[0];
  };
  /** The label that `content` gives. */
  const labelOf = (content: string, properties = {}, options?: DrawOptions) => {
    const drawing = only(
      `<TextSymbolizer><Label>${content}</Label></TextSymbolizer>`,
      properties,
      options,
    );
    return drawing?.kind === "text" ? drawing.text : undefined;
  };

  it("has lines", () => {
    expect(
      only(`<LineSymbolizer><Stroke>${css("stroke", "#ff0000")}${css("stroke-width", "2.5")}${css("stroke-opacity", "0.5")}
        ${css("stroke-linejoin", "bevel")}${css("stroke-linecap", "round")}${css("stroke-dasharray", "4 2,1")}${css("stroke-dashoffset", "3")}</Stroke>
        <PerpendicularOffset>4</PerpendicularOffset></LineSymbolizer>`),
    ).toEqual({
      kind: "line",
      pass: 0,
      rule: 0,
      unit: "pixel",
      options: {},
      stroke: {
        color: "#ff0000",
        opacity: 0.5,
        width: 2.5,
        lineJoin: "bevel",
        lineCap: "round",
        dashes: [4, 2, 1],
        dashOffset: 3,
      },
      offset: 4,
    });
  });

  it("has the values of the standard where the style has none", () => {
    const { drawings } = drawnOf(
      "<LineSymbolizer><Stroke/></LineSymbolizer><PolygonSymbolizer><Fill/></PolygonSymbolizer><PolygonSymbolizer><Stroke/></PolygonSymbolizer>",
    );
    expect(drawings).toMatchObject([
      { kind: "line", stroke: BLACK, offset: 0 },
      { kind: "polygon", fill: { color: "#808080", opacity: 1 } },
      { kind: "polygon", stroke: BLACK },
    ]);
    expect(drawings[1]).not.toHaveProperty("stroke");
    expect(drawings[2]).not.toHaveProperty("fill");
  });

  it("has colors that a browser knows, also when they are numbers as GeoServer reads them", () => {
    for (const [color, known] of [
      ["#ECC00", "#0ECC00"],
      ["#cc9a", "#00cc9a"],
      ["0x0ecc00", "#0ecc00"],
      [" #0ecc00 ", "#0ecc00"],
      ["red", "red"],
    ] as const) {
      const fill = `<PolygonSymbolizer><Fill>${css("fill", color)}</Fill></PolygonSymbolizer>`;
      expect(only(fill)).toHaveProperty("fill.color", known);
    }
  });

  it("has marks and images, the first of which that can be shown is used", () => {
    const image = `<ExternalGraphic><OnlineResource xlink:type="simple" xlink:href="http://x.example/\${kind}.svg"/><Format>image/svg+xml</Format></ExternalGraphic>`;
    expect(
      only(
        `<PointSymbolizer><Graphic>${image}<Mark><WellKnownName>circle</WellKnownName><Fill>${css("fill", "#00ff00")}</Fill></Mark><Mark/>
        <Opacity>0.8</Opacity><Size><ogc:Mul>${property("n")}${literal("2")}</ogc:Mul></Size><Rotation>45</Rotation></Graphic></PointSymbolizer>`,
        { n: 6, kind: "port" },
      ),
    ).toMatchObject({
      kind: "point",
      graphic: {
        symbols: [
          { kind: "image", url: "http://x.example/port.svg", format: "image/svg+xml" },
          { kind: "mark", name: "circle", fill: { color: "#00ff00", opacity: 1 } },
          { kind: "mark", name: "square" },
        ],
        opacity: 0.8,
        size: 12,
        rotation: 45,
        anchor: [0.5, 0.5],
        displacement: [0, 0],
      },
    });
  });

  it("has the size of the standard for a mark, and none for an image", () => {
    const image =
      '<ExternalGraphic><OnlineResource xlink:type="simple" xlink:href="a.png"/><Format>image/png</Format></ExternalGraphic>';
    expect(only("<PointSymbolizer><Graphic><Mark/></Graphic></PointSymbolizer>")).toHaveProperty(
      "graphic.size",
      6,
    );
    expect(
      only(`<PointSymbolizer><Graphic>${image}</Graphic></PointSymbolizer>`),
    ).not.toHaveProperty("graphic.size");
  });

  it("has patterns in fills and along lines", () => {
    const graphic =
      "<Graphic><Mark><WellKnownName>shape://slash</WellKnownName></Mark><Size>8</Size></Graphic>";
    expect(
      only(
        `<PolygonSymbolizer><Fill><GraphicFill>${graphic}</GraphicFill></Fill><Stroke><GraphicStroke>${graphic}</GraphicStroke></Stroke></PolygonSymbolizer>`,
      ),
    ).toMatchObject({
      fill: { graphic: { symbols: [{ name: "shape://slash" }], size: 8 } },
      stroke: { graphic: { symbols: [{ name: "shape://slash" }], size: 8 } },
    });
  });

  it("has labels at points", () => {
    expect(
      only(
        `<TextSymbolizer><Label>${property("name")} (${property("n")})</Label>
        <Font>${css("font-family", "Arial")}${css("font-family", "Sans")}${css("font-size", "12")}${css("font-style", "italic")}${css("font-weight", "bold")}</Font>
        <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0</AnchorPointY></AnchorPoint>
        <Displacement><DisplacementX>0</DisplacementX><DisplacementY>5</DisplacementY></Displacement><Rotation>-30</Rotation></PointPlacement></LabelPlacement>
        <Halo><Radius>2</Radius><Fill>${css("fill", "#ffffff")}</Fill></Halo><Fill>${css("fill", "#333333")}</Fill>
        <Priority>${property("n")}</Priority><VendorOption name="autoWrap">60</VendorOption></TextSymbolizer>`,
        { name: "Bern", n: 7 },
      ),
    ).toEqual({
      kind: "text",
      pass: 0,
      rule: 0,
      unit: "pixel",
      options: { autoWrap: "60" },
      text: "Bern (7)",
      font: { families: ["Arial", "Sans"], size: 12, style: "italic", weight: "bold" },
      fill: { color: "#333333", opacity: 1 },
      halo: { radius: 2, fill: { color: "#ffffff", opacity: 1 } },
      placement: { kind: "point", anchor: [0.5, 0], displacement: [0, 5], rotation: -30 },
      priority: 7,
    });
  });

  it("has labels along lines, and the usual font", () => {
    expect(
      only(
        "<TextSymbolizer><Label>A</Label><LabelPlacement><LinePlacement><PerpendicularOffset>3</PerpendicularOffset></LinePlacement></LabelPlacement><Halo/></TextSymbolizer>",
      ),
    ).toMatchObject({
      font: { families: [], size: 10, style: "normal", weight: "normal" },
      fill: { color: "#000000", opacity: 1 },
      halo: { radius: 1, fill: { color: "#ffffff", opacity: 1 } },
      placement: { kind: "line", offset: 3 },
    });
  });

  it("has no label without a text", () => {
    expect(
      drawnOf(
        `<TextSymbolizer><Label>${property("name")}</Label></TextSymbolizer>`,
        featureOf({ name: null }),
      ),
    ).toEqual({ drawings: [], reports: [] });
  });

  it("has spaces in a label as in XML that is written over lines", () => {
    expect(labelOf(`\n   ${property("a")}\n   and more\n  `, { a: "One" })).toBe("One and more");
    expect(labelOf(`${property("a")} ${property("a")}`, { a: "One" })).toBe("One One");
  });

  it("can have another geometry, or one that is made of it", () => {
    expect(only(pointAt(property("center")))).toMatchObject({ geometry: { property: "center" } });
    expect(only(pointAt(call("offset", property("geom"), literal("5"))))).toMatchObject({
      geometry: { property: "geom", function: "offset", arguments: ["5"] },
    });
  });

  it("has the unit of its sizes", () => {
    for (const unit of ["metre", "foot", "pixel"]) {
      expect(only(lineIn(`http://www.opengeospatial.org/se/units/${unit}`))?.unit).toBe(unit);
    }
    expect(drawnOf(lineIn("mile"))).toMatchObject({
      drawings: [{ unit: "pixel" }],
      reports: [expect.stringContaining("mile")],
    });
  });

  it("leaves rasters out", () => {
    expect(drawnOf("<RasterSymbolizer/>")).toEqual({ drawings: [], reports: [] });
  });

  describe("a value", () => {
    it.each([
      [
        "arithmetic",
        `<ogc:Add>${property("n")}<ogc:Div>${literal("9")}${literal("2")}</ogc:Div></ogc:Add>`,
        "14.5",
      ],
      ["subtraction", `<ogc:Sub>${property("n")}${literal("0.5")}</ogc:Sub>`, "9.5"],
      ["strTrim", call("strTrim", literal(" a ")), "a"],
      ["strSubstring", call("strSubstring", literal("abcdef"), literal("3"), literal("5")), "de"],
      ["strConcat", call("strConcat", literal("a"), property("n")), "a10"],
      [
        "Recode",
        call("Recode", property("n"), literal("9"), literal("x"), literal("10"), literal("y")),
        "y",
      ],
      [
        "Categorize",
        call("Categorize", property("n"), literal("low"), literal("10"), literal("high")),
        "high",
      ],
      [
        "Categorize, preceding",
        call(
          "Categorize",
          property("n"),
          literal("low"),
          literal("10"),
          literal("high"),
          literal("preceding"),
        ),
        "low",
      ],
      [
        "Interpolate",
        call(
          "Interpolate",
          property("n"),
          literal("0"),
          literal("0"),
          literal("20"),
          literal("50"),
        ),
        "25",
      ],
      [
        "Interpolate, of colors",
        call(
          "Interpolate",
          property("n"),
          literal("0"),
          literal("#000000"),
          literal("20"),
          literal("#ff0064"),
          literal("color"),
        ),
        "#800032",
      ],
      [
        "if_then_else",
        call(
          "if_then_else",
          call("equalTo", property("n"), literal("10")),
          literal("a"),
          literal("b"),
        ),
        "a",
      ],
      [
        "numberFormat",
        call("numberFormat", literal("#,##0.00"), literal("1234567.891")),
        "1,234,567.89",
      ],
      ["numberFormat, whole", call("numberFormat", literal("#"), literal("1012.6")), "1013"],
      ["geometryType", call("geometryType", property("geom")), "LineString"],
      ["sqrt", call("sqrt", literal("16")), "4"],
    ])("can have %s", (_name, expression, text) => {
      expect(labelOf(expression, { n: 10 })).toBe(text);
    });

    it("can depend on what the application gives", () => {
      expect(labelOf(call("env", literal("size"), literal("5")))).toBe("5");
      expect(labelOf(call("env", literal("size"), literal("5")), {}, { env: { size: 8 } })).toBe(
        "8",
      );
      expect(labelOf(call("language"), {}, { language: "it" })).toBe("it");
    });

    it.each([
      ["${15+5}", "20"],
      ["${0.25*2}", "0.5"],
      ["${(n - 4) / 3}", "2"],
      ["${strConcat('#FF','0000')}", "#FF0000"],
      ["${env('low', 3)}", "3"],
      ["${if_then_else(equalTo(kind,'It''s'),'star','circle')}", "star"],
      ['${"n"} of ${n}', "10 of 10"],
      ["$5", "$5"],
    ])("can be an expression in text: %s", (text, value) => {
      expect(labelOf(text, { n: 10, kind: "It's" })).toBe(value);
    });

    it("is that of the standard when it cannot be worked out, with a report", () => {
      for (const [value, cause] of [
        [call("magic"), "magic"],
        ["wide", "wide"],
        [property("b"), '"b"'],
        [property("a"), "x"],
        ["${1 +}", "1 +"],
        [`<ogc:Div>${literal("1")}${literal("0")}</ogc:Div>`, "zero"],
      ] as const) {
        const { drawings, reports } = drawnOf(
          `<LineSymbolizer><Stroke>${css("stroke-width", value)}</Stroke></LineSymbolizer>`,
          featureOf({ a: "x" }),
        );
        expect(drawings).toMatchObject([{ stroke: { width: 1 } }]);
        expect(reports).toEqual([expect.stringContaining(cause)]);
      }
    });
  });

  it("tells its kinds apart", () => {
    const [drawing] = drawnOf("<LineSymbolizer><Stroke/></LineSymbolizer>").drawings;
    if (drawing?.kind === "line") {
      expectTypeOf(drawing).toEqualTypeOf<LineDrawing>();
    }
    expect(drawing?.kind).toBe("line");
  });
});
