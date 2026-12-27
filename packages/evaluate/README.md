# @sld-ts/evaluate

Works out how a feature is drawn with a map style in Styled Layer Descriptor (SLD) 1.0.0 or 1.1.0, as plain data for any map. Both versions give the same, but for a label without an anchor: it is to the right of its point in 1.0.0, and centered in 1.1.0, as the standards have it.

```sh
npm install @sld-ts/evaluate @sld-ts/parser @xmlez/adapter-domparser
```

```ts
import { drawFeature, findStyle } from "@sld-ts/evaluate";
import { parseSld } from "@sld-ts/parser";
import { domParserAdapter } from "@xmlez/adapter-domparser";

const style = findStyle(parseSld(xml, domParserAdapter), { layer: "roads" });
if (style !== undefined) {
  drawFeature(style, feature, {
    scale: 25_000,
    onReport: ({ message }) => console.warn(message),
  });
  // [{ kind: "line", pass: 0, rule: 2, unit: "pixel", stroke: { color: "#ff0000", width: 2, ... }, ... }]
}
```

The feature is one of GeoJSON, such as those that `@gml-ts/geojson` gives.

- **`findStyle`** gives the style with a name, or the default one of a layer.
- **`drawFeature`** gives lines, polygons, points and texts, with all values worked out: filters, scales, arithmetic and functions. What the style leaves out has the value of the standard.

## Drawing

- **Draw pass by pass.** Draw all features with `pass` 0, then all with 1, and so on. A road with a border has two passes, so that borders do not cross other roads.
- **Sizes are in `unit`.** For metres on the ground, a pixel is `scale * 0.00028` metres.
- **Up is positive** in a `displacement`, and an `anchor` is from the bottom left. On a canvas, up is negative.
- **`geometry` can name a function,** such as `centroid`. The application has to do it.
- **Colors are for CSS.** One such as `0xff0000` or `#ecc00` is read as the number that it is for GeoServer: `#ff0000` and `#0ecc00`.
- **Symbols are turned first,** and then moved by their `displacement`. An image without a `size` has its own, or 16 pixels when it has none, as an SVG can.
- **Images are addresses,** as the style has them. Some are relative, or files of the server that cannot be reached, so the next of the `symbols` can be needed.
- **What is only for the legend** (`inclusion`, an option of GeoServer) is left out.
- **`options` has what GeoServer adds** to a symbolizer, such as `autoWrap`, as text.

## What is not known is not guessed

`onReport` is told, with the pass and the rule. **A rule whose filter is not known does not apply,** nor do the rules for the rest of the features. A value that is not known is that of the standard.

- **Spatial filters,** such as `BBOX`, since geometries are not compared.
- **Properties that the feature does not have.** One that is `null` has no value, and is not reported.
- **Styles that change the features first** (`Transformation`), such as a heat map. That pass is left out.
- **Functions that are not among these:**

| For        | Functions                                                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Values     | `Recode`, `Categorize`, `Interpolate`, `env`, `language`, `if_then_else`                                                                                  |
| Conditions | `equalTo`, `notEqualTo`, `lessThan`, `lessEqualThan`, `greaterThan`, `greaterEqualThan`, `between`, `in`, `isNull`, `not`                                 |
| Texts      | `strConcat`, `Concatenate`, `strTrim`, `strSubstring`, `strSubstringStart`, `strToLowerCase`, `strToUpperCase`, `strLength`, `strIndexOf`, `numberFormat` |
| Numbers    | `abs`, `ceil`, `floor`, `round`, `sqrt`, `pow`, `exp`, `log`, `sin`, `cos`, `tan`, `atan2`, `toDegrees`, `toRadians`, `pi`, `min`, `max`                  |
| Geometry   | `geometryType`, `dimension`, `isCoverage`                                                                                                                 |
| SE 1.1.0   | `Categorize`, `Interpolate`, `Recode`, `Concatenate`, `ChangeCase`, `Trim`, `Substring`, `StringLength`. The others give their `fallbackValue`            |

Expressions of GeoServer in text, such as `${env('low', 3)}`, are worked out too. The values for `env` and `language` come from the options.

When comparing, numbers are compared as numbers, two texts are equal only when they are the same, and nothing is equal to a property without a value.

`drawRules` gives what each rule draws without a feature, also for rasters. It is what [`@sld-ts/legend`](../legend) is made of.

Not looked at by `drawFeature`: rasters, the filters of a layer (`LayerFeatureConstraints`), and the options of GeoServer for a whole pass but `ruleEvaluation`.
