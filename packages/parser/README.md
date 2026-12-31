# @sld-ts/parser

Parses and builds map styles in Styled Layer Descriptor (SLD) 1.0.0 and 1.1.0, typed by [`@sld-ts/sld100`](../sld100) and [`@sld-ts/sld110`](../sld110).

```sh
npm install @sld-ts/parser @xmlez/adapter-domparser
```

The adapter parses the XML: `@xmlez/adapter-domparser` in browsers, or `@xmlez/adapter-sax` and `@xmlez/adapter-fast-xml-parser` anywhere.

```ts
import { buildSld, parseSld } from "@sld-ts/parser";
import { domParserAdapter } from "@xmlez/adapter-domparser";

const sld = parseSld(xml, domParserAdapter, {
  onReport: ({ path, message }) => console.warn(path, message),
});
sld.items?.map(({ kind, Name }) => `${kind}: ${Name}`); // ["NamedLayer: roads"]

if (sld.version === "1.0.0") {
  // The types of @sld-ts/sld100. Otherwise they are those of @sld-ts/sld110.
}

buildSld(sld, domParserAdapter); // XML again
```

`parseSe` and `buildSe` do the same for a style or a symbolizer of SE 1.1.0 without SLD around it.

## What is kept

- **The structure:** layers, styles, passes, rules and symbolizers stay in their order, which is the order of drawing. So do text and expressions in a label, and the values and thresholds of a `Categorize`.
- **What servers add:** `VendorOption`, `Transformation`, `Priority`, the `Graphic` of a label, functions in a `Geometry`, and in 1.0.0 also `uom`, `PerpendicularOffset`, `AnchorPoint` and `Displacement`, and the `type` and `extended` of a `ColorMap`.
- **The default style of MapServer:** it has `IsDefault` in the wrong namespace in 1.1.0, and it is read all the same.
- **Expressions of GeoServer in text,** such as `${env('low', 3)}`. The `quantity` and `opacity` of a `ColorMapEntry` in 1.0.0 are texts for this reason.
- **A geometry in a filter,** as XML nodes in `content`, which `@gml-ts/parser` can read.

Not kept: the titles in other languages that GeoServer has (`Localized`), which are reported; and without a report comments, prefixes, spaces between elements, and an order of elements that differs from that of the standard and has no meaning.

## What does not fit

It is left out, `onReport` is told, and the rest is read. **Use `onReport`:** a rule whose filter could not be read has an empty `Filter` or none, and would then be for every feature. [`@sld-ts/evaluate`](../evaluate) does not apply a rule with an empty one.

| In the document                                              | What is read                       |
| ------------------------------------------------------------ | ---------------------------------- |
| No version, or one such as `1.0`                             | The nearest version                |
| A `UserStyle` that is not in a layer                         | It is left out                     |
| A layer without a name                                       | It is left out                     |
| A function as a whole filter, which some editors write       | The filter is empty                |
| Something else than SLD 1.0.0 or 1.1.0, or without namespace | Nothing: it throws a `NotSldError` |

With `errors: "throw"`, a value that does not fit throws instead. An element that the types do not have is reported in both cases.

The `path` counts the elements with the same name, from 0: `Rule[0]/LineSymbolizer[1]` is the second `LineSymbolizer` of the first rule, whatever is between them.
