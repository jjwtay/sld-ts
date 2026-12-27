# @sld-ts/legend

The legend of a map style in Styled Layer Descriptor (SLD) 1.0.0 or 1.1.0, and the colors for the values of a raster, as plain data for any map.

```sh
npm install @sld-ts/legend @sld-ts/evaluate @sld-ts/parser @xmlez/adapter-domparser
```

```ts
import { findStyle } from "@sld-ts/evaluate";
import { legendOf, rasterColor } from "@sld-ts/legend";
import { parseSld } from "@sld-ts/parser";
import { domParserAdapter } from "@xmlez/adapter-domparser";

const style = findStyle(parseSld(xml, domParserAdapter), { layer: "roads" });
const entries = style === undefined ? [] : legendOf(style, { scale: 25_000 });
entries.map(({ title, name }) => title ?? name); // ["Motorways", "Other roads"]
```

## Entries

There is one for each rule, in the order of drawing:

- **`title`, `name` and `abstract`,** as far as the style has them.
- **`drawings`,** the same lines, polygons and points that `drawFeature` of [`@sld-ts/evaluate`](../evaluate) gives. Draw all of them on top of each other for a sample.
- **`graphic`,** a symbol that the style has for the legend, to use instead of the `drawings`.
- **`rasters`,** with the colors of a raster.
- **`minScale` and `maxScale`,** and `isForRest` for the rule for all other features.

What GeoServer has only for the map (`inclusion`) is left out. So are labels, which means that a rule that only has a label has an entry without drawings.

**Some styles take colors or sizes from the feature.** Give an `example` of one, or the values are those of the standard, which `onReport` is told.

## Colors of rasters

```ts
const colors = entries[0]?.rasters[0]?.colors;
if (colors !== undefined) {
  colors.entries.map(({ color, label }) => [color, label]); // for the legend
  rasterColor(colors, 12.5); // { color: "#00ff00", opacity: 1 }, or undefined for none
}
```

| `kind`      | What it means                                                                            |
| ----------- | ---------------------------------------------------------------------------------------- |
| `ramp`      | Colors go from one into the next. Below the first and above the last, they stay the same |
| `intervals` | One color for the values `from` one `to` another                                         |
| `values`    | Colors for single values                                                                 |

- **An interval of GeoServer has the color of its upper end,** as its map images have. Its documentation says the lower one.
- **`rasterColor` is quick,** also with tens of thousands of colors, so it can be used for each pixel.
- **The `opacity` of the raster** comes on top of that of the color.
- **No data:** leave out the value that stands for it before.
- **Not worked out,** and reported: a change of the contrast, and the interpolation `cubic`. The choice of bands and the shading of a relief are not looked at.
