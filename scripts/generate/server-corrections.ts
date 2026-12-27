/** What map servers write in styles, and the schemas of the OGC do not have. */
import type { Correction } from "./corrections.ts";

const SLD_100 = "http://schemas.opengis.net/sld/1.0.0/StyledLayerDescriptor.xsd";
const SYMBOLIZER_110 = "http://schemas.opengis.net/se/1.1.0/Symbolizer.xsd";
const FEATURE_STYLE_110 = "http://schemas.opengis.net/se/1.1.0/FeatureStyle.xsd";

const END = "</xsd:schema>";
const optional = (name: string): string => `<xsd:element ref="${name}" minOccurs="0"/>`;
const options = (prefix: string): string =>
  `<xsd:element ref="${prefix}:VendorOption" minOccurs="0" maxOccurs="unbounded"/>`;

/** `find` with `added` after it. */
function after(location: string, find: string, added: string, reason: string): Correction {
  return { location, find, replace: `${find}${added}`, reason };
}

/** The elements of GeoServer that both versions get. */
const declarations = (prefix: string): string => `
  <xsd:element name="VendorOption">
    <xsd:annotation><xsd:documentation>An option of GeoServer, such as "group" or "autoWrap".</xsd:documentation></xsd:annotation>
    <xsd:complexType mixed="true">
      <xsd:complexContent mixed="true">
        <xsd:extension base="${prefix}:ParameterValueType">
          <xsd:attribute name="name" type="xsd:string" use="required"/>
        </xsd:extension>
      </xsd:complexContent>
    </xsd:complexType>
  </xsd:element>
  <xsd:element name="Transformation">
    <xsd:annotation><xsd:documentation>What GeoServer does with the data before it is drawn.</xsd:documentation></xsd:annotation>
    <xsd:complexType><xsd:sequence><xsd:element ref="ogc:Function"/></xsd:sequence></xsd:complexType>
  </xsd:element>
  <xsd:element name="Priority" type="${prefix}:ParameterValueType">
    <xsd:annotation><xsd:documentation>Which labels GeoServer places first: those with the highest value.</xsd:documentation></xsd:annotation>
  </xsd:element>
`;

const GEOSERVER = "GeoServer has it";

/** The last elements of a symbolizer in the schema: as many as make it the only one with them. */
const endOf = (prefix: string, indent: string, ...names: readonly string[]): string =>
  names.map((name) => optional(`${prefix}:${name}`)).join(`\n${indent}`);

const T5 = "\t".repeat(5);
const T6 = "\t".repeat(6);

const attribute = (name: string, use: string): string =>
  `<xsd:attribute name="${name}" type="xsd:string"${use}/>`;

/** What is drawn can be made of the geometry, such as the start of a line. */
const geometryOf = (location: string): Correction => ({
  location,
  find: '<xsd:element ref="ogc:PropertyName"/>',
  replace:
    '<xsd:choice><xsd:element ref="ogc:PropertyName"/><xsd:element ref="ogc:Function"/></xsd:choice>',
  reason: GEOSERVER,
});

/** `escape` is the name in 1.0.0, and `escapeChar` in 1.1.0. Servers mix them up, so both can have both. */
function escapeOf(version: string, own: string, other: string, indent: string): Correction {
  const required = ["wildCard", "singleChar", own].map((name) =>
    attribute(name, ' use="required"'),
  );
  return {
    location: `http://schemas.opengis.net/filter/${version}/filter.xsd`,
    find: required.join(`\n${indent}`),
    replace: ["wildCard", "singleChar", "escape", "escapeChar"]
      .map((name) => attribute(name, ""))
      .join(`\n${indent}`),
    reason: `MapServer writes ${other}, and others leave them out`,
  };
}

export const SERVERS_100: readonly Correction[] = [
  {
    location: SLD_100,
    find: '<xsd:attribute name="version" type="xsd:string" use="required" fixed="1.0.0"/>',
    replace:
      '<xsd:attribute name="version" use="required"><xsd:simpleType><xsd:restriction base="xsd:string"><xsd:enumeration value="1.0.0"/></xsd:restriction></xsd:simpleType></xsd:attribute>',
    reason: "the type of the version tells the documents apart, as in 1.1.0",
  },
  { location: SLD_100, find: END, replace: `${declarations("sld")}${END}`, reason: GEOSERVER },
  after(
    SLD_100,
    endOf("sld", T6, "Geometry", "Stroke"),
    `<xsd:element name="PerpendicularOffset" type="sld:ParameterValueType" minOccurs="0"/>${options("sld")}`,
    "GeoServer and MapServer have the offset of 1.1.0 here too",
  ),
  after(SLD_100, endOf("sld", T6, "Geometry", "Fill", "Stroke"), options("sld"), GEOSERVER),
  after(SLD_100, endOf("sld", T6, "Geometry", "Graphic"), options("sld"), GEOSERVER),
  after(
    SLD_100,
    endOf("sld", T6, "Halo", "Fill"),
    `${optional("sld:Graphic")}${optional("sld:Priority")}${options("sld")}`,
    GEOSERVER,
  ),
  after(SLD_100, optional("sld:ImageOutline"), options("sld"), GEOSERVER),
  after(
    SLD_100,
    endOf("sld", T5, "Size", "Rotation"),
    `${optional("sld:AnchorPoint")}${optional("sld:Displacement")}`,
    "GeoServer has those of 1.1.0 here too",
  ),
  {
    location: SLD_100,
    find: '<xsd:element ref="sld:Rule" maxOccurs="unbounded"/>',
    replace: `${optional("sld:Transformation")}<xsd:element ref="sld:Rule" maxOccurs="unbounded"/>${options("sld")}`,
    reason: GEOSERVER,
  },
  after(
    SLD_100,
    '<xsd:element ref="sld:Symbolizer" maxOccurs="unbounded"/>',
    options("sld"),
    GEOSERVER,
  ),
  after(
    SLD_100,
    `types are derived from this base type.
      </xsd:documentation>
\t\t</xsd:annotation>`,
    '<xsd:attribute name="uom" type="xsd:string"/>',
    "GeoServer has the unit of 1.1.0 here too",
  ),
  after(
    SLD_100,
    '<xsd:element ref="sld:ColorMapEntry"/>\n\t\t\t</xsd:choice>',
    '<xsd:attribute name="type" type="xsd:string"/><xsd:attribute name="extended" type="xsd:string"/>',
    "GeoServer has it: `ramp`, `intervals` or `values`",
  ),
  ...["opacity", "quantity"].map((name) => ({
    location: SLD_100,
    find: `<xsd:attribute name="${name}" type="xsd:double"/>`,
    replace: `<xsd:attribute name="${name}" type="xsd:string"/>`,
    reason: "GeoServer allows an expression, such as `${env('maximum', 100)}`",
  })),
  geometryOf(SLD_100),
  escapeOf("1.0.0", "escape", "escapeChar", "\t\t\t\t"),
];

export const SERVERS_110: readonly Correction[] = [
  {
    location: SYMBOLIZER_110,
    find: END,
    replace: `${declarations("se")}${END}`,
    reason: GEOSERVER,
  },
  after(SYMBOLIZER_110, endOf("se", T5, "Stroke", "PerpendicularOffset"), options("se"), GEOSERVER),
  after(
    SYMBOLIZER_110,
    endOf("se", T5, "Displacement", "PerpendicularOffset"),
    options("se"),
    GEOSERVER,
  ),
  after(SYMBOLIZER_110, endOf("se", T5, "Geometry", "Graphic"), options("se"), GEOSERVER),
  after(
    SYMBOLIZER_110,
    endOf("se", T5, "Halo", "Fill"),
    `${optional("se:Graphic")}${optional("se:Priority")}${options("se")}`,
    GEOSERVER,
  ),
  after(SYMBOLIZER_110, optional("se:ImageOutline"), options("se"), GEOSERVER),
  {
    location: FEATURE_STYLE_110,
    find: '<xsd:choice maxOccurs="unbounded">\n\t\t\t\t<xsd:element ref="se:Rule"/>\n\t\t\t\t<xsd:element ref="se:OnlineResource"/>\n\t\t\t</xsd:choice>',
    replace: `${optional("se:Transformation")}<xsd:choice maxOccurs="unbounded"><xsd:element ref="se:Rule"/><xsd:element ref="se:OnlineResource"/></xsd:choice>${options("se")}`,
    times: 2,
    reason: GEOSERVER,
  },
  after(
    FEATURE_STYLE_110,
    '<xsd:element ref="se:Symbolizer" maxOccurs="unbounded"/>',
    options("se"),
    GEOSERVER,
  ),
  {
    location: SYMBOLIZER_110,
    find: `<xsd:element ref="se:Value"/>
\t\t\t\t\t<xsd:sequence minOccurs="0" maxOccurs="unbounded">
\t\t\t\t\t\t<xsd:element ref="se:Threshold"/>
\t\t\t\t\t\t<xsd:element ref="se:Value"/>
\t\t\t\t\t</xsd:sequence>`,
    replace:
      '<xsd:choice minOccurs="0" maxOccurs="unbounded"><xsd:element ref="se:Value"/><xsd:element ref="se:Threshold"/></xsd:choice>',
    reason: "values and thresholds alternate, and as one list their order is kept",
  },
  geometryOf(SYMBOLIZER_110),
  escapeOf("1.1.0", "escapeChar", "escape", " ".repeat(12)),
];
