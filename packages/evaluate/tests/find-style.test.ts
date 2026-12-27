import { parseSld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";
import { describe, expect, it } from "vitest";

import { drawFeature, findStyle } from "../src/index.js";
import { drawnWith, featureOf, sld100, sld110 } from "./helpers/styles.js";

const style = (name: string, isDefault = "") =>
  `<UserStyle><Name>${name}</Name>${isDefault}<FeatureTypeStyle><Rule><PolygonSymbolizer/></Rule></FeatureTypeStyle></UserStyle>`;
const SLD = parseSld(
  `<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" version="1.0.0">
  <NamedLayer><Name>empty</Name><NamedStyle><Name>elsewhere</Name></NamedStyle></NamedLayer>
  <NamedLayer><Name>roads</Name>${style("a")}${style("b", "<IsDefault>1</IsDefault>")}</NamedLayer>
  <NamedLayer><Name>rails</Name>${style("c")}${style("d")}</NamedLayer></StyledLayerDescriptor>`,
  saxAdapter,
);

describe("findStyle", () => {
  it("gives the default style of a layer, or its first", () => {
    expect(findStyle(SLD, { layer: "roads" })?.Name).toBe("b");
    expect(findStyle(SLD, { layer: "rails" })?.Name).toBe("c");
    expect(findStyle(SLD)?.Name).toBe("b");
  });

  it("gives a style by its name", () => {
    expect(findStyle(SLD, { layer: "rails", style: "d" })?.Name).toBe("d");
    expect(findStyle(SLD, { style: "a" })?.Name).toBe("a");
  });

  it("gives nothing when the document does not have it", () => {
    expect(findStyle(SLD, { layer: "empty" })).toBeUndefined();
    expect(findStyle(SLD, { layer: "other" })).toBeUndefined();
    expect(findStyle(SLD, { layer: "roads", style: "elsewhere" })).toBeUndefined();
  });
});

const passWith = (value: string) =>
  `<FeatureTypeStyle><Rule><PolygonSymbolizer><Fill><SvgParameter name="fill">${value}</SvgParameter></Fill></PolygonSymbolizer></Rule></FeatureTypeStyle>`;

const colorOf = (value: string, n: unknown) => {
  const { drawings, reports } = drawnWith(sld110(passWith(value)), featureOf({ n }));
  const [drawing] = drawings;
  return [drawing?.kind === "polygon" ? drawing.fill?.color : undefined, reports.length];
};

const passWithImage = (encoding: string) =>
  `<FeatureTypeStyle><Rule><PointSymbolizer><Graphic><ExternalGraphic><InlineContent encoding="${encoding}">aGk=</InlineContent><Format>image/png</Format></ExternalGraphic></Graphic></PointSymbolizer></Rule></FeatureTypeStyle>`;

describe("version 1.1.0 alone", () => {
  const LOOKUP = "<LookupValue><ogc:PropertyName>n</ogc:PropertyName></LookupValue>";

  it("has its own functions, with a value for when they cannot be worked out", () => {
    const categorize = (of = "") =>
      `<Categorize fallbackValue="#999999"${of}>${LOOKUP}<Value>#aa0000</Value><Threshold>5</Threshold><Value>#00aa00</Value></Categorize>`;
    expect(colorOf(categorize(), 4)).toEqual(["#aa0000", 0]);
    expect(colorOf(categorize(), 5)).toEqual(["#00aa00", 0]);
    expect(colorOf(categorize(' threshholdsBelongTo="preceding"'), 5)).toEqual(["#aa0000", 0]);
    expect(colorOf(categorize(), null)).toEqual(["#999999", 0]);
    const interpolate = `<Interpolate fallbackValue="#999999" method="color">${LOOKUP}<InterpolationPoint><Data>0</Data><Value>#000000</Value></InterpolationPoint><InterpolationPoint><Data>10</Data><Value>#0000ff</Value></InterpolationPoint></Interpolate>`;
    expect(colorOf(interpolate, 2)).toEqual(["#000033", 0]);
    expect(colorOf(interpolate, 20)).toEqual(["#0000ff", 0]);
    const recode = `<Recode fallbackValue="#999999">${LOOKUP}<MapItem><Data>1</Data><Value>#111111</Value></MapItem></Recode>`;
    expect(colorOf(recode, 1)).toEqual(["#111111", 0]);
    expect(colorOf(recode, 2)).toEqual(["#999999", 0]);
  });

  it("has functions for texts", () => {
    const text = "<StringValue><ogc:PropertyName>n</ogc:PropertyName></StringValue>";
    for (const [value, result] of [
      [
        `<Substring fallbackValue="">${text}<Position>2</Position><Length>3</Length></Substring>`,
        "xyz",
      ],
      [`<Substring fallbackValue="">${text}<Position>4</Position></Substring>`, "zwa"],
      [
        `<Concatenate fallbackValue=""><StringValue>a</StringValue><StringValue><Substring fallbackValue="">${text}<Position>0</Position></Substring></StringValue></Concatenate>`,
        "a",
      ],
      [`<Trim fallbackValue="" stripOffPosition="both" stripOffChar="a">${text}</Trim>`, "xyzw"],
      [`<Trim fallbackValue="" stripOffChar="a">${text}</Trim>`, "xyzwa"],
      [`<ChangeCase fallbackValue="" direction="toUpper">${text}</ChangeCase>`, "AXYZWA"],
      [`<StringLength fallbackValue="">${text}</StringLength>`, "6"],
      [
        `<Concatenate fallbackValue="">${text}<StringValue>!</StringValue></Concatenate>`,
        "axyzwa!",
      ],
      [
        `<FormatDate fallbackValue="none"><DateValue>x</DateValue><Pattern>YYYY</Pattern></FormatDate>`,
        "none",
      ],
    ] as const) {
      expect(colorOf(value, "axyzwa")).toEqual([result, 0]);
    }
  });

  it("has images in the style itself", () => {
    expect(drawnWith(sld110(passWithImage("base64")), featureOf({}))).toMatchObject({
      drawings: [{ graphic: { symbols: [{ url: "data:image/png;base64,aGk=" }] } }],
      reports: [],
    });
    expect(drawnWith(sld110(passWithImage("xml")), featureOf({}))).toMatchObject({
      drawings: [{ graphic: { symbols: [{ kind: "mark", name: "square" }] } }],
      reports: [expect.stringContaining("image")],
    });
  });

  it("can have its rules elsewhere, which is reported", () => {
    const sld = sld110(
      '<FeatureTypeStyle><OnlineResource xlink:type="simple" xlink:href="http://x.example/rules.xml"/></FeatureTypeStyle>',
    );
    expect(drawnWith(sld, featureOf({}))).toEqual({
      drawings: [],
      reports: [expect.stringContaining("http://x.example/rules.xml")],
    });
  });
});

describe("a label without an anchor", () => {
  it("is where the standard of its version has it", () => {
    const label =
      "<FeatureTypeStyle><Rule><TextSymbolizer><Label>A</Label></TextSymbolizer></Rule></FeatureTypeStyle>";
    expect(drawnWith(sld100(label), featureOf({})).drawings).toMatchObject([
      { placement: { kind: "point", anchor: [0, 0.5] } },
    ]);
    expect(drawnWith(sld110(label), featureOf({})).drawings).toMatchObject([
      { placement: { kind: "point", anchor: [0.5, 0.5] } },
    ]);
  });
});

describe("a report", () => {
  it("tells where the cause is", () => {
    const found = findStyle(
      sld110(
        `<FeatureTypeStyle><Rule><PolygonSymbolizer/></Rule><Rule><PolygonSymbolizer><Fill><SvgParameter name="fill"><ogc:Function name="magic"/></SvgParameter></Fill></PolygonSymbolizer></Rule></FeatureTypeStyle>`,
      ),
    );
    const reports: unknown[] = [];
    if (found !== undefined) {
      drawFeature(found, featureOf({}), { onReport: (report) => reports.push(report) });
    }
    expect(reports).toEqual([{ pass: 0, rule: 1, message: expect.stringContaining("magic") }]);
  });
});
