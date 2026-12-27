# Introduction

sld-ts is a set of TypeScript packages for map styles in Styled Layer Descriptor (SLD) of the
OGC. GeoServer, MapServer, QGIS and others write them. They say how the features of a layer are
drawn: which rules there are, for which features and scales, and with which colors, symbols and
labels.

| Package                                  | What it is                                          |
| ---------------------------------------- | --------------------------------------------------- |
| [`@sld-ts/parser`](/packages/parser)     | Parses and builds SLD 1.0.0 and 1.1.0, and SE 1.1.0 |
| [`@sld-ts/evaluate`](/packages/evaluate) | How a feature is drawn, as plain data               |
| [`@sld-ts/legend`](/packages/legend)     | The legend of a style, and the colors of rasters    |
| [`@sld-ts/sld100`](/packages/sld100)     | Types for SLD 1.0.0                                 |
| [`@sld-ts/sld110`](/packages/sld110)     | Types for SLD 1.1.0 and SE 1.1.0                    |

## What it does not do

- **Draw a map.** You get plain data, such as a color and a width, and draw with the map or the
  canvas that you have. [Try it](/guide/try-it) has a small one.
- **Get styles from a server.** Give the text of a style to the parser.
- **Turn a style into that of a map library.** [GeoStyler](https://github.com/geostyler/geostyler-sld-parser)
  does that. sld-ts is for the result of the style itself: for each feature, or each value of a
  raster.

Next: [Getting started](/guide/getting-started).
