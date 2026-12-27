# Plan

Typed SLD for TypeScript. Started from the [roadmap of wms-ts](https://github.com/jjwtay/wms-ts/blob/main/ROADMAP.md) on December 27, 2026. The decisions are at the end.

## Scope

Supporting libraries for an application that comes later: read the style of a layer from a server, change it and write it back, and tell how a feature is drawn with it.

- **SLD 1.0.0 and 1.1.0,** the second with SE 1.1.0.
- **What servers add is kept:** the elements that GeoServer has on top of the standard, such as `VendorOption`.
- **No map libraries and no fetching.** What a style says comes out as plain data, for any map.
- **Not planned:** the styles of other formats (Mapbox, QGIS, CartoCSS), GetMap sent as XML, and running the transformations of GeoServer, such as its heat maps.

## What there is already

Looked at on December 27, 2026.

| Library                         | What it has                                                                                                          | What is different here                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `geostyler-sld-parser` 9.2.0    | Reads and writes both versions, through the one style model of GeoStyler, which also has OpenLayers, Mapbox and QGIS | It keeps what fits its model. Here the document stays as it is |
| `@nieuwlandgeo/sldreader` 2.2.1 | Reads both versions, and gives a style function for OpenLayers. It has some options of GeoServer and QGIS            | It needs OpenLayers, has no types and does not write           |

Both are maintained. **GeoStyler is the better choice to turn a style into that of a map library, or for an editor of styles.** What is missing is a library that keeps all of a document, and one that says how a feature is drawn without a map library.

### Compared with real styles

184 styles: 61 in version 1.0.0 of 9 servers and 11 in version 1.1.0 of 2, through `GetStyles`; 111 of the documentation and the tests of GeoServer; and 1 of the OGC. 154 of them say how something is drawn. Each was read and written back:

|                                                      | GeoStyler | A trial of this |
| ---------------------------------------------------- | --------- | --------------- |
| Same layers, styles, rules and symbolizers, in order | 124       | 152             |
| Changed                                              | 22        | 0               |
| Not read                                             | 8         | 2               |
| Of the 54 from servers, the same                     | 36        | 54              |

- **GeoStyler puts all rules in one list.** So the two passes that draw a road with a border become one, and styles of which only one is to be used are all drawn. It does not tell.
- **The two that the trial did not read** have no namespace. They are tests of GeoServer.
- **Size,** gzipped and with the library that parses XML: 36 kB for GeoStyler. `@sld-ts/parser` has 29 kB, or 18 kB when it only reads, without that library, which the application chooses. So size is no reason to choose either.

## What was measured

### Generating

`xmlez` 0.19 generates types and parsers of both versions. The unmodified schemas have two problems, and small changes to a copy in memory, as for the schemas of AWC in `avwx-ts`, solve both:

- **Size:** the parser of 1.1.0 has 3 MB of source, since a filter can have any geometry of GML. With the geometry kept as XML nodes it has 475 kB, and 48 kB when minified instead of 260 kB. `@gml-ts/parser` can read those nodes.
- **Loss:** of the 184 styles, 126 came back with all of their elements. With the elements that servers add, 165 did. Of the other 19, 14 are tests of GeoServer that are not valid.

The elements to add: `VendorOption`, `Transformation`, `Priority`, the `Graphic` of a label, `PerpendicularOffset`, `uom`, `AnchorPoint` and `Displacement` in 1.0.0, the `type` and `extended` of a `ColorMap`, and both names of the escape character in `PropertyIsLike`, since MapServer writes that of 1.0.0 in 1.1.0.

### Styles

- **`GetStyles` works on 9 of the 16 servers that were tried,** with GeoServer, MapServer and others. Version 1.1.0 has to be asked for.
- **Colors of rasters are common on servers.** One style of NOAA has 439,777 entries, 55 MB. The trial read it in 1.2 seconds.
- **Some are empty:** 18 of the 72 from servers name a layer and have no rules.
- **GeoServer has expressions in text,** as `${env('minimum', 0)}`, also where the standard has a number, such as the `quantity` of a `ColorMapEntry`. So such values are texts, and are read as numbers where they are used.
- **The order of the elements in `Categorize` is lost,** since values and thresholds alternate. A change to the schema, which makes them one list, solves it.
- **The version matters:** the same things have other names in 1.1.0, such as `SvgParameter` for `CssParameter`, and `Description` around `Title`.

## Packages

The npm scope is `@sld-ts`.

| Package            | What it is                                                                                         | Source         |
| ------------------ | -------------------------------------------------------------------------------------------------- | -------------- |
| `@sld-ts/sld100`   | Types for SLD 1.0.0, with what servers add                                                         | Generated      |
| `@sld-ts/sld110`   | Types for SLD 1.1.0 and SE 1.1.0, with what servers add                                            | Generated      |
| `@sld-ts/parser`   | Parses and builds both versions                                                                    | Generated core |
| `@sld-ts/evaluate` | How a feature is drawn at a scale: the rules that apply, with all values worked out, as plain data | Hand-written   |
| `@sld-ts/legend`   | The entries of a legend: each rule, and each color of a raster, as plain data                      | Hand-written   |

## Order

1. **Documents, 0.1.0 (done):** `sld100`, `sld110` and `parser`.
   - Done when the styles of the sample that are valid are written back with all elements, and the examples of the OGC in the same order, including `Categorize`.
   - Reached on December 27, 2026: all 11 examples of the OGC came back the same, and 168 of the 184 styles with all of their elements, among them all 72 from servers. Of the other 16, 15 are tests of GeoServer that are not valid, and one has titles in several languages (`Localized`), which GeoServer adds and which are left out with a report.
2. **Features, 0.2.0 (done):** `evaluate`. It takes a style, the properties of a feature and a scale, and gives lines, fills, marks and labels with colors and sizes. Both versions give the same, but for the place of a label without an anchor, which the standards have differently.
   - Filters and arithmetic first, then the functions that the sample has. One that is not known is reported, and never guessed.
   - Done when the features of a layer of a server get the same colors as in its map image.
   - Reached on December 27, 2026: features of three layers of two servers have the same colors as in the map images, among them 11 colors of the warnings of Germany, whose style has 63 rules. All styles of the sample are worked out; what is reported is a `Transformation`, a stroke that is filled with a symbol, and the function `language` without a value for it.
3. **Legends, 0.3.0 (done):** `legend`, and the color of a value of a raster.
   - Reached on December 27, 2026: legends of all styles of the sample, and the colors for values of four rasters of four servers are the same as in the map images, with each of the three kinds of colors.

Each step is useful without the next one, so the work can stop after any of them. Nothing is released until all of the new libraries are done.

## Decisions

Settled on December 27, 2026:

- **It is built,** milestone 1 first. then `evaluate`.
- **Each document keeps the types of its version,** and `version` tells which. `evaluate` hides the difference.
- **A GeoServer document without a `NamedLayer` is not read:** its style is left out with a report. Only tests have it.
- **Fixtures are written by hand.** The code and tests of GeoServer have the GPL, its documentation has another license, and the styles of servers have terms of their own.
- **Both names of the escape character are in both versions,** and functions are in `Geometry`, as GeoServer has them.
- **An unknown filter draws nothing,** and neither do the rules for the rest. Spatial filters are such ones, since no style of the sample has any.
- **An interval of a raster has the color of its upper end,** as the code and the map images of GeoServer have it. Its documentation says the lower one.
