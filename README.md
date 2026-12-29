<h1 align="center">
  <!-- One image with its own background: a <picture> follows the color scheme of the system, which can differ from the theme of GitHub. -->
  <img src="docs/public/logo-banner.svg" alt="sld-ts" height="120">
</h1>

Typed libraries for map styles in Styled Layer Descriptor (SLD) 1.0.0 and 1.1.0, with Symbology Encoding (SE) 1.1.0: parsing, building, and what a style says about a feature. A sibling of [wms-ts](https://github.com/jjwtay/wms-ts) and [wfs-ts](https://github.com/jjwtay/wfs-ts).

The [documentation](https://jjwtay.github.io/sld-ts/) has guides, a page to try styles and the API reference.

| Package                                 | What it is                                                            |
| --------------------------------------- | --------------------------------------------------------------------- |
| [`@sld-ts/parser`](packages/parser)     | Parses and builds both versions, with what servers add                |
| [`@sld-ts/evaluate`](packages/evaluate) | How a feature is drawn: rules, colors, sizes and texts, as plain data |
| [`@sld-ts/legend`](packages/legend)     | The legend of a style, and the colors of rasters, as plain data       |
| [`@sld-ts/sld100`](packages/sld100)     | Types for SLD 1.0.0                                                   |
| [`@sld-ts/sld110`](packages/sld110)     | Types for SLD 1.1.0 and SE 1.1.0                                      |

Nothing is published yet. The [plan](PLAN.md) has the scope and the decisions.

To turn a style into that of a map library, use [GeoStyler](https://github.com/geostyler/geostyler-sld-parser).

## License

[MIT](LICENSE). The XML Schemas in `schemas/` are of the Open Geospatial Consortium and keep their own terms.
