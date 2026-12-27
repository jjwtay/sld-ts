/** The data and the styles of the page to try the packages on. */

/** A feature of the small map, in pixels: x to the right, y down. */
export interface SampleFeature {
  readonly geometry: {
    readonly type: "Polygon" | "LineString" | "Point";
    /** The positions of the only ring or line, or of the point alone. */
    readonly positions: readonly (readonly [x: number, y: number])[];
  };
  readonly properties: Readonly<Record<string, string | number>>;
}

/** A style to try, and what it is for. */
export interface Sample {
  readonly title: string;
  readonly text: string;
  /** None for a raster. */
  readonly features?: readonly SampleFeature[];
  readonly sld: string;
}

const area = (
  use: string,
  name: string,
  ...positions: readonly (readonly [number, number])[]
): SampleFeature => ({ geometry: { type: "Polygon", positions }, properties: { use, name } });

const road = (
  kind: string,
  ...positions: readonly (readonly [number, number])[]
): SampleFeature => ({ geometry: { type: "LineString", positions }, properties: { kind } });

const place = (name: string, people: number, x: number, y: number): SampleFeature => ({
  geometry: { type: "Point", positions: [[x, y]] },
  properties: { name, people },
});

const AREAS: readonly SampleFeature[] = [
  area("forest", "Oak Wood", [10, 10], [150, 10], [170, 90], [90, 130], [10, 110]),
  area("water", "Long Lake", [180, 20], [310, 10], [310, 90], [240, 110], [190, 80]),
  area("town", "Hill Town", [30, 140], [130, 130], [150, 210], [20, 210]),
  area("farm", "Low Farm", [175, 125], [305, 115], [300, 210], [170, 210]),
];

const ROADS: readonly SampleFeature[] = [
  road("main", [0, 60], [110, 80], [200, 150], [320, 170]),
  road("main", [170, 0], [160, 110], [140, 220]),
  road("small", [20, 220], [70, 130], [60, 0]),
  road("small", [220, 0], [240, 90], [320, 100]),
  road("track", [200, 220], [250, 140], [320, 30]),
];

const PLACES: readonly SampleFeature[] = [
  place("Aldby", 900, 60, 60),
  place("Marton", 6000, 190, 50),
  place("Kelsey", 24_000, 110, 150),
  place("Ferry", 90_000, 240, 150),
];

const sld = (layer: string, rules: string): string => `<StyledLayerDescriptor version="1.0.0"
    xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>${layer}</Name>
    <UserStyle>
${rules}
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
`;

const useRule = (title: string, use: string, fill: string): string => `        <Rule>
          <Title>${title}</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>use</ogc:PropertyName>
              <ogc:Literal>${use}</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <PolygonSymbolizer>
            <Fill><CssParameter name="fill">${fill}</CssParameter></Fill>
          </PolygonSymbolizer>
        </Rule>`;

const lineRule = (title: string, filter: string, stroke: string, width: number): string =>
  `        <Rule>
          <Title>${title}</Title>
          ${filter}
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">${stroke}</CssParameter>
              <CssParameter name="stroke-width">${width}</CssParameter>
              <CssParameter name="stroke-linecap">round</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>`;

const IS_MAIN =
  "<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>kind</ogc:PropertyName><ogc:Literal>main</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>";

export const SAMPLES: readonly Sample[] = [
  {
    title: "Areas",
    text: "Each rule has a filter. The last one is for all that the others do not apply to. The names are in a pass of their own.",
    features: AREAS,
    sld: sld(
      "areas",
      `      <FeatureTypeStyle>
${useRule("Forest", "forest", "#a5d29a")}
${useRule("Water", "water", "#9cc7ea")}
        <Rule>
          <Title>Other land</Title>
          <ElseFilter/>
          <PolygonSymbolizer>
            <Fill><CssParameter name="fill">#ece5d3</CssParameter></Fill>
            <Stroke>
              <CssParameter name="stroke">#8d8468</CssParameter>
              <CssParameter name="stroke-dasharray">6 3</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
      <FeatureTypeStyle>
        <Rule>
          <TextSymbolizer>
            <Label><ogc:PropertyName>name</ogc:PropertyName></Label>
            <Font><CssParameter name="font-size">13</CssParameter></Font>
            <LabelPlacement>
              <PointPlacement>
                <AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint>
              </PointPlacement>
            </LabelPlacement>
            <Halo><Radius>2</Radius></Halo>
            <Fill><CssParameter name="fill">#33402f</CssParameter></Fill>
          </TextSymbolizer>
        </Rule>
      </FeatureTypeStyle>`,
    ),
  },
  {
    title: "Roads",
    text: "The first pass draws the borders of all roads, and the second one the roads. So no border crosses a road.",
    features: ROADS,
    sld: sld(
      "roads",
      `      <FeatureTypeStyle>
${lineRule("Border of a main road", IS_MAIN, "#8a4b12", 10)}
${lineRule("Border of another road", "<ElseFilter/>", "#8c8c8c", 6)}
      </FeatureTypeStyle>
      <FeatureTypeStyle>
${lineRule("Main road", IS_MAIN, "#ffb45e", 7)}
${lineRule("Other road", "<ElseFilter/>", "#ffffff", 4)}
      </FeatureTypeStyle>`,
    ),
  },
  {
    title: "Places",
    text: "The size is calculated from the number of people. The legend takes it from an example.",
    features: PLACES,
    sld: sld(
      "places",
      `      <FeatureTypeStyle>
        <Rule>
          <Title>Place, larger with more people</Title>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>circle</WellKnownName>
                <Fill><CssParameter name="fill">#c2410c</CssParameter></Fill>
                <Stroke>
                  <CssParameter name="stroke">#ffffff</CssParameter>
                  <CssParameter name="stroke-width">2</CssParameter>
                </Stroke>
              </Mark>
              <Size>
                <ogc:Add>
                  <ogc:Literal>8</ogc:Literal>
                  <ogc:Div>
                    <ogc:PropertyName>people</ogc:PropertyName>
                    <ogc:Literal>4000</ogc:Literal>
                  </ogc:Div>
                </ogc:Add>
              </Size>
            </Graphic>
          </PointSymbolizer>
          <TextSymbolizer>
            <Label><ogc:PropertyName>name</ogc:PropertyName></Label>
            <Font>
              <CssParameter name="font-size">13</CssParameter>
              <CssParameter name="font-weight">bold</CssParameter>
            </Font>
            <LabelPlacement>
              <PointPlacement>
                <AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0</AnchorPointY></AnchorPoint>
                <Displacement><DisplacementX>0</DisplacementX><DisplacementY>18</DisplacementY></Displacement>
              </PointPlacement>
            </LabelPlacement>
            <Halo><Radius>2</Radius></Halo>
          </TextSymbolizer>
        </Rule>
      </FeatureTypeStyle>`,
    ),
  },
  {
    title: "A raster",
    text: 'The colors of a map of heights. Change the type to "intervals" to see steps.',
    sld: sld(
      "heights",
      `      <FeatureTypeStyle>
        <Rule>
          <RasterSymbolizer>
            <ColorMap type="ramp">
              <ColorMapEntry color="#2b7bb9" quantity="0" label="0 m"/>
              <ColorMapEntry color="#a8d8a0" quantity="100" label="100 m"/>
              <ColorMapEntry color="#f5e79e" quantity="300" label="300 m"/>
              <ColorMapEntry color="#b5713c" quantity="600" label="600 m"/>
              <ColorMapEntry color="#ffffff" quantity="1000" label="1000 m"/>
            </ColorMap>
          </RasterSymbolizer>
        </Rule>
      </FeatureTypeStyle>`,
    ),
  },
];

/** A made up height in metres for a place on the small map. */
export function heightAt(x: number, y: number): number {
  const hill = (atX: number, atY: number, height: number, size: number): number =>
    height * Math.exp(-((x - atX) ** 2 + (y - atY) ** 2) / size ** 2);
  return hill(100, 80, 1050, 70) + hill(230, 150, 650, 60) + hill(290, 30, 250, 50);
}
