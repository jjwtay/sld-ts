/**
 * A filter can have any geometry of GML, which makes the parser of SLD 1.1.0 six times as large. Styles
 * hardly have any, so geometries are XML nodes here, which `@gml-ts/parser` can read.
 */
import type { Correction } from "./corrections.ts";

const reason = "a geometry is kept as XML nodes, so that the parser does not have all of GML";
const ANY = '<xsd:any namespace="http://www.opengis.net/gml" processContents="skip"/>';
const IMPORT = '<xsd:import namespace="http://www.opengis.net/gml"';

/** One correction to the schema at `location`, which removes something or puts nodes in its place. */
const at =
  (location: string) =>
  (find: string, replace: string): Correction => ({ location, find, replace, reason });

const filter100 = at("http://schemas.opengis.net/filter/1.0.0/filter.xsd");
const filter110 = at("http://schemas.opengis.net/filter/1.1.0/filter.xsd");
const symbolizer110 = at("http://schemas.opengis.net/se/1.1.0/Symbolizer.xsd");
const sld110 = at("http://schemas.opengis.net/sld/1.1.0/StyledLayerDescriptor.xsd");

export const GEOMETRY_100: readonly Correction[] = [
  filter100(`${IMPORT} schemaLocation="http://schemas.opengis.net/gml/2.1.2/geometry.xsd"/>`, ""),
  // The operand of most operators, then that of BBOX, then that of DWithin and Beyond.
  filter100('<xsd:element ref="gml:_Geometry"/>\n\t\t\t\t\t\t<xsd:element ref="gml:Box"/>', ANY),
  filter100('<xsd:element ref="gml:Box"/>', ANY),
  filter100('<xsd:element ref="gml:_Geometry"/>', ANY),
];

export const GEOMETRY_110: readonly Correction[] = [
  filter110(
    `${IMPORT}\n               schemaLocation="http://schemas.opengis.net/gml/3.1.1/base/geometryAggregates.xsd"/>`,
    "",
  ),
  filter110(
    '<xsd:attribute ref="gml:id" use="required"/>',
    '<xsd:attribute name="id" type="xsd:string"/>',
  ),
  filter110(
    '<xsd:element ref="gml:_Geometry"/>\n                  <xsd:element ref="gml:Envelope"/>',
    ANY,
  ),
  filter110('<xsd:element ref="gml:Envelope"/>', ANY),
  filter110('<xsd:element ref="gml:_Geometry"/>', ANY),
  symbolizer110(
    `${IMPORT} schemaLocation="http://schemas.opengis.net/gml/3.1.1/base/units.xsd"/>`,
    "",
  ),
  sld110(`${IMPORT} schemaLocation="http://schemas.opengis.net/gml/3.1.1/base/feature.xsd"/>`, ""),
  sld110(
    '<xsd:element ref="gml:FeatureCollection" maxOccurs="unbounded"/>',
    ANY.replace("/>", ' maxOccurs="unbounded"/>'),
  ),
  {
    location: "http://schemas.opengis.net/sld/1.1.0/StyledLayerDescriptor.xsd",
    find: '<xsd:include schemaLocation="sldAll.xsd"/>',
    replace: "",
    reason: "it adds the requests of WMS, which are not a part of a style",
  },
];
