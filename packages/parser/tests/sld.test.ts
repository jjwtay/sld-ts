import { XmlDataError } from "@xmlez/adapter";
import { describe, expect, expectTypeOf, it } from "vitest";

import {
  buildSe,
  buildSld,
  NotSldError,
  parseSe,
  parseSld,
  type Sld,
  type Sld100,
  type Sld110,
} from "../src/index.js";
import { ADAPTERS, adapter } from "./helpers/adapters.js";
import { outlineOf } from "./helpers/outline.js";

const OGC = 'xmlns:ogc="http://www.opengis.net/ogc"';
const layer = (content: string) =>
  `<NamedLayer><Name>roads</Name><UserStyle><IsDefault>1</IsDefault><FeatureTypeStyle>${content}</FeatureTypeStyle></UserStyle></NamedLayer>`;
const sld100 = (content: string, version = ' version="1.0.0"') =>
  `<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" ${OGC}${version}>${layer(content)}</StyledLayerDescriptor>`;
const SE = 'xmlns="http://www.opengis.net/se"';
/** With the elements of SE in the default namespace, as MapServer writes them. */
const sld110 = (content: string) =>
  `<s:StyledLayerDescriptor xmlns:s="http://www.opengis.net/sld" ${SE} ${OGC} version="1.1.0">${layer(
    content,
  ).replaceAll(/<(\/?)(NamedLayer|UserStyle|IsDefault)/g, "<$1s:$2")}</s:StyledLayerDescriptor>`;

const ROAD = `<Rule><Name>big</Name>
  <ogc:Filter><ogc:PropertyIsLike wildCard="*" singleChar="." escape="!">
    <ogc:PropertyName>type</ogc:PropertyName><ogc:Literal>high*</ogc:Literal></ogc:PropertyIsLike></ogc:Filter>
  <MaxScaleDenominator>7.0E7</MaxScaleDenominator>
  <LineSymbolizer><Stroke><CssParameter name="stroke">#333333</CssParameter>
    <CssParameter name="stroke-width"><ogc:Mul><ogc:PropertyName>lanes</ogc:PropertyName><ogc:Literal>2</ogc:Literal></ogc:Mul></CssParameter></Stroke></LineSymbolizer>
  <PolygonSymbolizer/>
  <LineSymbolizer><Stroke/></LineSymbolizer></Rule>`;
const road110 = ROAD.replaceAll("CssParameter", "SvgParameter");

const filterWith = (geometry: string) =>
  `<Rule><ogc:Filter><ogc:Intersects><ogc:PropertyName>geom</ogc:PropertyName>${geometry}</ogc:Intersects></ogc:Filter><PolygonSymbolizer/></Rule>`;
const likeWith = (name: string) => ROAD.replace("escape=", `${name}=`);

/** Reads `xml`, checks that nothing is lost, and gives the document and what is written of it. */
function there(xml: string, each = adapter): { sld: Sld; written: string } {
  const reports: string[] = [];
  const sld = parseSld(xml, each, {
    onReport: ({ path, message }) => reports.push(`${path}: ${message}`),
  });
  expect(reports).toEqual([]);
  return { sld, written: buildSld(sld, each) };
}

describe.each(ADAPTERS)("a style, with %s", (_, each) => {
  it.each([
    ["1.0.0", sld100(ROAD)],
    ["1.1.0", sld110(road110)],
  ])("of version %s is read, and written the same", (version, xml) => {
    const { sld, written } = there(xml, each);
    expect(sld).toMatchObject({ kind: "StyledLayerDescriptor", version });
    expect(outlineOf(written)).toEqual(outlineOf(xml));
    expect(parseSld(written, each)).toEqual(sld);
  });
});

describe("a style", () => {
  it("has its symbolizers in the order in which they are drawn", () => {
    const { sld } = there(sld100(ROAD));
    const [first] = sld.items ?? [];
    const style = first?.kind === "NamedLayer" ? first.items?.[0] : undefined;
    expect(style).toMatchObject({
      kind: "UserStyle",
      IsDefault: true,
      FeatureTypeStyle: [
        {
          Rule: [
            {
              Name: "big",
              MaxScaleDenominator: 7e7,
              Symbolizer: [
                { kind: "LineSymbolizer" },
                { kind: "PolygonSymbolizer" },
                { kind: "LineSymbolizer" },
              ],
            },
          ],
        },
      ],
    });
  });

  it("keeps text and expressions in their order", () => {
    const label = `<Rule><TextSymbolizer><Label>A <ogc:PropertyName>ref</ogc:PropertyName> (<ogc:PropertyName>name</ogc:PropertyName>)</Label></TextSymbolizer></Rule>`;
    const xml = sld100(label);
    expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
  });

  it("keeps a geometry in a filter as XML", () => {
    const point = `<g:Point xmlns:g="http://www.opengis.net/gml" srsName="EPSG:4326"><g:pos>4 50</g:pos></g:Point>`;
    for (const xml of [sld100(filterWith(point)), sld110(filterWith(point))]) {
      expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
    }
  });

  it("keeps the order of values and thresholds, which is what they mean", () => {
    const xml = sld110(`<Rule><RasterSymbolizer><ColorMap><Categorize fallbackValue="#000000">
      <LookupValue>Rasterdata</LookupValue><Value>#00ff00</Value><Threshold>0</Threshold><Value>#0000ff</Value>
      <Threshold>100</Threshold><Value>#ff0000</Value></Categorize></ColorMap></RasterSymbolizer></Rule>`);
    expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
  });
});

describe("what servers add", () => {
  const option = '<VendorOption name="group">yes</VendorOption>';
  const graphic = "<Graphic><Mark><WellKnownName>circle</WellKnownName></Mark></Graphic>";
  const transformation =
    '<Transformation><ogc:Function name="vec:Heatmap"><ogc:Function name="parameter"><ogc:Literal>data</ogc:Literal></ogc:Function></ogc:Function></Transformation>';
  const both = `${transformation}<Rule>
    <LineSymbolizer uom="http://www.opengeospatial.org/se/units/metre"><Stroke/><PerpendicularOffset>4</PerpendicularOffset>${option}</LineSymbolizer>
    <PolygonSymbolizer>${option}</PolygonSymbolizer>
    <PointSymbolizer><Graphic><Mark/><Size>8</Size><Rotation>45</Rotation><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0</AnchorPointY></AnchorPoint><Displacement><DisplacementX>1</DisplacementX><DisplacementY>2</DisplacementY></Displacement></Graphic>${option}</PointSymbolizer>
    <TextSymbolizer><Label>A</Label>${graphic}<Priority><ogc:PropertyName>people</ogc:PropertyName></Priority>${option}</TextSymbolizer>
    <RasterSymbolizer>${option}</RasterSymbolizer>${option}</Rule>${option}`;

  it.each([
    ["1.0.0", sld100(both)],
    ["1.1.0", sld110(both)],
  ])("is kept in version %s", (_, xml) => {
    expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
  });

  it("is kept in the colors of a raster, also when a number is an expression", () => {
    const xml =
      sld100(`<Rule><RasterSymbolizer><ColorMap type="intervals" extended="true"><ColorMapEntry color="#00ff00" quantity="\${env('low', 3)}" opacity="0.5"/>
      <ColorMapEntry color="\${env('color', '#ff0000')}" quantity="10" label="more"/></ColorMap></RasterSymbolizer></Rule>`);
    expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
  });

  it("can be the default style in the namespace of SE, as MapServer has it", () => {
    const right = sld110(road110);
    const wrong = right.replaceAll("s:IsDefault", "IsDefault");
    expect(wrong).not.toBe(right);
    expect(there(wrong).sld).toEqual(there(right).sld);
  });

  it("can be a function that makes the geometry to draw", () => {
    const start = `<Rule><PointSymbolizer><Geometry><ogc:Function name="startPoint"><ogc:PropertyName>geom</ogc:PropertyName></ogc:Function></Geometry></PointSymbolizer></Rule>`;
    for (const xml of [sld100(start), sld110(start)]) {
      expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
    }
  });

  it("can be the name that the other version has for the escape character", () => {
    for (const xml of [sld100(likeWith("escapeChar")), sld110(road110)]) {
      expect(outlineOf(there(xml).written)).toEqual(outlineOf(xml));
    }
  });
});

describe("the version", () => {
  it.each([
    ["", "1.0.0"],
    [' version="1.0"', "1.0.0"],
    [' version="1.0.20"', "1.0.0"],
  ])("is that of the namespaces, or the nearest one: %j", (written, version) => {
    const reports: string[] = [];
    const xml = sld100(ROAD, written);
    const sld = parseSld(xml, adapter, { onReport: ({ path }) => reports.push(path) });
    expect(sld.version).toBe(version);
    expect(reports).toEqual(["/StyledLayerDescriptor/@version"]);
    expect(() => parseSld(xml, adapter, { errors: "throw" })).toThrow(XmlDataError);
  });

  it("is 1.1.0 when there is none, and SE is declared", () => {
    expect(parseSld(sld110(road110).replace(' version="1.1.0"', ""), adapter).version).toBe(
      "1.1.0",
    );
  });

  it("tells the types apart", () => {
    const sld = parseSld(sld100(ROAD), adapter);
    expectTypeOf(sld).toEqualTypeOf<Sld>();
    if (sld.version === "1.0.0") {
      expectTypeOf(sld).toEqualTypeOf<Sld100>();
    } else {
      expectTypeOf(sld).toEqualTypeOf<Sld110>();
    }
  });
});

describe("a document that is something else", () => {
  it.each([
    "<html/>",
    '<StyledLayerDescriptor version="1.0.0"/>',
    '<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" version="0.7.2"/>',
    '<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" version="2.0.0"/>',
    '<ServiceExceptionReport xmlns="http://www.opengis.net/ogc" version="1.2.0"/>',
  ])("throws: %s", (xml) => {
    expect(() => parseSld(xml, adapter)).toThrow(NotSldError);
    expect(() => parseSld(xml, adapter)).toThrow(XmlDataError);
  });
});

describe("what does not fit", () => {
  const xml = sld100(
    ROAD.replace("<PolygonSymbolizer/>", "<PolygonSymbolizer><Glow/></PolygonSymbolizer>"),
  );

  it("is left out and reported, and the rest is read", () => {
    const paths: string[] = [];
    parseSld(xml, adapter, { onReport: ({ path }) => paths.push(path) });
    expect(paths).toEqual([expect.stringMatching(/PolygonSymbolizer.*\/Glow$/)]);
    expect(() => parseSld(xml, adapter)).not.toThrow();
  });

  it.each([
    ["1.0.0", sld100],
    ["1.1.0", sld110],
  ])("is reported with a path that counts the symbolizers of one kind, in %s", (_, sld) => {
    const paths: string[] = [];
    const symbolizers =
      "<PolygonSymbolizer/><LineSymbolizer/><LineSymbolizer><Glow/></LineSymbolizer>";
    parseSld(sld(`<Rule>${symbolizers}</Rule>`), adapter, {
      onReport: ({ path }) => paths.push(path),
    });
    expect(paths).toEqual([expect.stringMatching(/\/Rule\[0\]\/LineSymbolizer\[1\]\/Glow$/)]);
  });
});

describe("a document of SE alone", () => {
  it.each(ADAPTERS)("is read, and written the same, with %s", (_, each) => {
    const style = `<FeatureTypeStyle ${SE} ${OGC} version="1.1.0">${road110}</FeatureTypeStyle>`;
    const line = `<LineSymbolizer ${SE} version="1.1.0"><Stroke/></LineSymbolizer>`;
    const coverage = `<CoverageStyle ${SE} version="1.1.0"><Rule><RasterSymbolizer/></Rule></CoverageStyle>`;
    for (const xml of [style, line, coverage]) {
      const document = parseSe(xml, each);
      expect(xml.startsWith(`<${document.kind} `)).toBe(true);
      expect(outlineOf(buildSe(document, each))).toEqual(outlineOf(xml));
    }
  });

  it("throws for something else", () => {
    expect(() => parseSe(sld110(road110), adapter)).toThrow(NotSldError);
    expect(() => parseSe("<FeatureTypeStyle/>", adapter)).toThrow(NotSldError);
  });
});
