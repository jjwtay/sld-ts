import { findStyle } from "@sld-ts/evaluate";
import { parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";
import { describe, expect, it } from "vitest";

import { legendOf, type LegendOptions, rasterColor } from "../src/index.js";

const OGC = 'xmlns:ogc="http://www.opengis.net/ogc" xmlns:xlink="http://www.w3.org/1999/xlink"';

const sld100 = (content: string): string =>
  `<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" ${OGC} version="1.0.0"><NamedLayer><Name>a</Name><UserStyle>${content}</UserStyle></NamedLayer></StyledLayerDescriptor>`;
const sld110 = (content: string): string =>
  `<s:StyledLayerDescriptor xmlns:s="http://www.opengis.net/sld" xmlns="http://www.opengis.net/se" ${OGC} version="1.1.0"><s:NamedLayer><Name>a</Name><s:UserStyle>${content
    .replaceAll("CssParameter", "SvgParameter")
    .replaceAll(
      /<Title>(.*?)<\/Title>/g,
      "<Description><Title>$1</Title></Description>",
    )}</s:UserStyle></s:NamedLayer></s:StyledLayerDescriptor>`;

function legendWith(xml: string, options: LegendOptions = {}) {
  const style = findStyle(parseSld(xml, saxAdapter));
  if (style === undefined) {
    throw new Error("no style");
  }
  const reports: string[] = [];
  const entries = legendOf(style, { ...options, onReport: ({ message }) => reports.push(message) });
  return { entries, reports };
}

const fill = (color: string) =>
  `<PolygonSymbolizer><Fill><CssParameter name="fill">${color}</CssParameter></Fill></PolygonSymbolizer>`;
const inclusionOf = (where: string) => `<VendorOption name="inclusion">${where}</VendorOption>`;

const pass = (...rules: readonly string[]) =>
  `<FeatureTypeStyle>${rules.map((rule) => `<Rule>${rule}</Rule>`).join("")}</FeatureTypeStyle>`;

describe.each([
  ["1.0.0", sld100],
  ["1.1.0", sld110],
])("the legend of a style of version %s", (_, xmlOf) => {
  it("has an entry for each rule, with what tells about it", () => {
    const filter =
      "<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>a</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>";
    const style =
      pass(
        `<Name>big</Name><Title>Big roads</Title>${filter}<MinScaleDenominator>10</MinScaleDenominator><MaxScaleDenominator>5000</MaxScaleDenominator>${fill("#ff0000")}`,
        `<ElseFilter/>${fill("#00ff00")}`,
      ) + pass(fill("#0000ff"));
    const { entries, reports } = legendWith(xmlOf(style));
    expect(reports).toEqual([]);
    expect(entries).toMatchObject([
      {
        pass: 0,
        rule: 0,
        name: "big",
        title: "Big roads",
        minScale: 10,
        maxScale: 5000,
        isForRest: false,
        drawings: [{ kind: "polygon", fill: { color: "#ff0000" } }],
        rasters: [],
      },
      { pass: 0, rule: 1, isForRest: true, drawings: [{ fill: { color: "#00ff00" } }] },
      { pass: 1, rule: 0, drawings: [{ fill: { color: "#0000ff" } }] },
    ]);
    expect(entries[2]).not.toHaveProperty("title");
  });

  it("has the rules at the scale of the map", () => {
    const style = pass(
      `<MaxScaleDenominator>100</MaxScaleDenominator>${fill("#ff0000")}`,
      fill("#00ff00"),
    );
    expect(legendWith(xmlOf(style), { scale: 500 }).entries.map(({ rule }) => rule)).toEqual([1]);
  });

  it("has the symbol that the style has for it", () => {
    const graphic =
      "<LegendGraphic><Graphic><Mark><WellKnownName>star</WellKnownName></Mark><Size>12</Size></Graphic></LegendGraphic>";
    expect(legendWith(xmlOf(pass(`${graphic}${fill("#ff0000")}`))).entries).toMatchObject([
      { graphic: { symbols: [{ kind: "mark", name: "star" }], size: 12 } },
    ]);
  });

  it("has no labels, and not what is only for the map", () => {
    const label =
      "<TextSymbolizer><Label><ogc:PropertyName>name</ogc:PropertyName></Label></TextSymbolizer>";
    const only = (color: string, where: string) =>
      fill(color).replace("</PolygonSymbolizer>", `${inclusionOf(where)}</PolygonSymbolizer>`);
    const style = pass(
      only("#ff0000", "mapOnly") + only("#00ff00", "legendOnly") + label,
      fill("#0000ff") + inclusionOf("mapOnly"),
    );
    const { entries, reports } = legendWith(xmlOf(style));
    expect(entries).toHaveLength(1);
    expect(entries).toMatchObject([{ drawings: [{ fill: { color: "#00ff00" } }] }]);
    expect(entries[0]?.drawings).toHaveLength(1);
    expect(reports).toEqual([]);
  });

  it("tells what depends on the feature, which can be given as an example", () => {
    const style = xmlOf(pass(fill("<ogc:PropertyName>color</ogc:PropertyName>")));
    const without = legendWith(style);
    expect(without.entries).toMatchObject([{ drawings: [{ fill: { color: "#808080" } }] }]);
    expect(without.reports).toEqual([expect.stringMatching(/"color" .*feature/)]);
    const example = { properties: { color: "#123456" } };
    expect(legendWith(style, { example })).toMatchObject({
      entries: [{ drawings: [{ fill: { color: "#123456" } }] }],
      reports: [],
    });
  });

  it("has a raster without colors of its own", () => {
    const style = pass("<RasterSymbolizer><Opacity>0.5</Opacity></RasterSymbolizer>");
    expect(legendWith(xmlOf(style)).entries).toMatchObject([
      { drawings: [], rasters: [{ opacity: 0.5 }] },
    ]);
  });
});

/** The first map of colors in `xml`, and what is reported. */
function colorsIn(xml: string, options?: LegendOptions) {
  const { entries, reports } = legendWith(xml, options);
  return { colors: entries[0]?.rasters[0]?.colors, reports };
}

const raster = (content: string) => pass(`<RasterSymbolizer>${content}</RasterSymbolizer>`);
const map100 = (attributes: string, ...entries: readonly string[]) =>
  sld100(
    raster(
      `<ColorMap ${attributes}>${entries.map((entry) => `<ColorMapEntry ${entry}/>`).join("")}</ColorMap>`,
    ),
  );

/** The colors for `values`, as `color opacity`. */
function seen(xml: string, values: readonly number[], options?: LegendOptions) {
  const { colors, reports } = colorsIn(xml, options);
  expect(reports).toEqual([]);
  return values.map((value) => {
    const color = colors && rasterColor(colors, value);
    return color && `${color.color} ${color.opacity}`;
  });
}

describe("the colors of a raster of version 1.0.0", () => {
  const ENTRIES = [
    'color="#000000" quantity="0" opacity="0" label="none"',
    'color="#0000ff" quantity="10"',
    'color="#ff00ff" quantity="20"',
  ];

  it("go from one into the next", () => {
    const xml = map100("", ...ENTRIES);
    expect(colorsIn(xml).colors).toEqual({
      kind: "ramp",
      curve: "linear",
      entries: [
        { value: 0, color: "#000000", opacity: 0, label: "none" },
        { value: 10, color: "#0000ff", opacity: 1 },
        { value: 20, color: "#ff00ff", opacity: 1 },
      ],
    });
    expect(seen(xml, [-5, 0, 2, 10, 15, 20, 99])).toEqual([
      "#000000 0",
      "#000000 0",
      "#000033 0.2",
      "#0000ff 1",
      "#8000ff 1",
      "#ff00ff 1",
      "#ff00ff 1",
    ]);
  });

  it("can jump at a value that is there twice", () => {
    const xml = map100(
      'type="ramp"',
      'color="#000000" quantity="0"',
      'color="#000064" quantity="10"',
      'color="#ff0000" quantity="10"',
      'color="#ff0064" quantity="20"',
    );
    expect(seen(xml, [5, 10, 15])).toEqual(["#000032 1", "#ff0000 1", "#ff0032 1"]);
  });

  it("can be for the values below them, down to the one before", () => {
    const xml = map100('type="intervals"', ...ENTRIES);
    expect(colorsIn(xml).colors).toEqual({
      kind: "intervals",
      boundary: "above",
      entries: [
        { to: 0, color: "#000000", opacity: 0, label: "none" },
        { from: 0, to: 10, color: "#0000ff", opacity: 1 },
        { from: 10, to: 20, color: "#ff00ff", opacity: 1 },
      ],
    });
    expect(seen(xml, [-1, 0, 9.9, 10, 20])).toEqual([
      "#000000 0",
      "#0000ff 1",
      "#0000ff 1",
      "#ff00ff 1",
      undefined,
    ]);
  });

  it("can be for single values", () => {
    const xml = map100('type="values"', ...ENTRIES);
    expect(colorsIn(xml).colors?.kind).toBe("values");
    expect(seen(xml, [0, 5, 10])).toEqual(["#000000 0", undefined, "#0000ff 1"]);
  });

  it("have none for no value", () => {
    expect(seen(map100("", ...ENTRIES), [Number.NaN])).toEqual([undefined]);
  });

  it("can have expressions of GeoServer", () => {
    const xml = map100(
      "",
      `color="\${env('low', '#000000')}" quantity="\${env('min', 0)}"`,
      'color="#0000ff" quantity="${5+5}"',
    );
    expect(seen(xml, [0, 10])).toEqual(["#000000 1", "#0000ff 1"]);
    expect(seen(xml, [5], { env: { min: 5, low: "#ff0000" } })).toEqual(["#ff0000 1"]);
  });

  it("are put in order, and are left out without a value, with a report", () => {
    const { colors, reports } = colorsIn(
      map100(
        "",
        'color="#0000ff" quantity="10"',
        'color="#000000" quantity="0"',
        'color="#ffffff"',
      ),
    );
    expect(colors?.entries).toMatchObject([{ value: 0 }, { value: 10 }]);
    expect(reports).toEqual([
      expect.stringContaining("quantity"),
      expect.stringContaining("order"),
    ]);
  });

  it("are reported when the contrast changes the values first", () => {
    const contrast = "<ContrastEnhancement><GammaValue>GAMMA</GammaValue></ContrastEnhancement>";
    const colors = '<ColorMap><ColorMapEntry color="#000000" quantity="0"/></ColorMap>';
    const reportsOf = (gamma: string) =>
      colorsIn(sld100(raster(colors + contrast.replace("GAMMA", gamma)))).reports;
    expect(reportsOf("1.0")).toEqual([]);
    expect(reportsOf("2")).toEqual([expect.stringContaining("contrast")]);
  });
});

const LOOKUP = "<LookupValue>Rasterdata</LookupValue>";
const map110 = (content: string) => sld110(raster(`<ColorMap>${content}</ColorMap>`));

const categorized = (belongsTo: string) =>
  map110(
    `<Categorize fallbackValue="#999999"${belongsTo}>${LOOKUP}<Value>#ff0000</Value><Threshold>0</Threshold><Value>#00ff00</Value><Threshold>10</Threshold><Value>#0000ff</Value></Categorize>`,
  );

const interpolated = (mode: string) =>
  map110(
    `<Interpolate fallbackValue="#999999" method="color"${mode}>${LOOKUP}<InterpolationPoint><Data>0</Data><Value>#000000</Value></InterpolationPoint><InterpolationPoint><Data>10</Data><Value>#0000c8</Value></InterpolationPoint></Interpolate>`,
  );

describe("the colors of a raster of version 1.1.0", () => {
  it("can have thresholds", () => {
    expect(colorsIn(categorized("")).colors).toEqual({
      kind: "intervals",
      boundary: "above",
      entries: [
        { to: 0, color: "#ff0000", opacity: 1 },
        { from: 0, to: 10, color: "#00ff00", opacity: 1 },
        { from: 10, color: "#0000ff", opacity: 1 },
      ],
    });
    expect(seen(categorized(""), [-1, 0, 10, 99])).toEqual([
      "#ff0000 1",
      "#00ff00 1",
      "#0000ff 1",
      "#0000ff 1",
    ]);
    expect(seen(categorized(' threshholdsBelongTo="preceding"'), [0, 0.1, 10])).toEqual([
      "#ff0000 1",
      "#00ff00 1",
      "#00ff00 1",
    ]);
  });

  it("can go from one into the next", () => {
    expect(seen(interpolated(""), [-1, 2.5, 5, 11])).toEqual([
      "#000000 1",
      "#000032 1",
      "#000064 1",
      "#0000c8 1",
    ]);
    expect(seen(interpolated(' mode="cosine"'), [2.5, 5])).toEqual(["#00001d 1", "#000064 1"]);
    const cubic = colorsIn(interpolated(' mode="cubic"'));
    expect(cubic).toEqual({ colors: undefined, reports: [expect.stringContaining("cubic")] });
  });

  it("can be in a style for coverages", () => {
    const colors = `<ColorMap><Categorize fallbackValue="">${LOOKUP}<Value>#ff0000</Value></Categorize></ColorMap>`;
    const xml = sld110(raster(colors).replaceAll("FeatureTypeStyle", "CoverageStyle"));
    expect(seen(xml, [1])).toEqual(["#ff0000 1"]);
  });
});
