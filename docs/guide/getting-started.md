# Getting started

```sh
npm install @sld-ts/parser @sld-ts/evaluate @sld-ts/legend @xmlez/adapter-domparser
```

GeoServer gives the styles of a layer with the request `GetStyles`:

```ts
import { drawFeature, findStyle } from "@sld-ts/evaluate";
import { legendOf } from "@sld-ts/legend";
import { parseSld } from "@sld-ts/parser";
import { domParserAdapter } from "@xmlez/adapter-domparser";

const url =
  "https://example.com/geoserver/wms?service=WMS&version=1.1.1&request=GetStyles&layers=roads";
const xml = await (await fetch(url)).text();
const onReport = ({ message }: { readonly message: string }) => console.warn(message);

const style = findStyle(parseSld(xml, domParserAdapter, { onReport }), { layer: "roads" });
if (style !== undefined) {
  const feature = {
    geometry: { type: "LineString" },
    properties: { kind: "main" },
  };
  drawFeature(style, feature, { scale: 25_000, onReport }); // lines, areas, symbols and labels
  legendOf(style, { scale: 25_000, onReport }); // an entry for each rule
}
```

- **In Node.js,** use `saxAdapter` of `@xmlez/adapter-sax`. There is no `DOMParser`.
- **The scale** is that of the map, such as `25_000` for 1:25,000. Many rules are only for some
  scales. Without it, the scale is not looked at, and all of them can apply.
- **The features** are those of GeoJSON. Only their properties, their `id` and the type of their
  geometry are looked at.

## Draw in the right order

A style can have several passes. Draw all features with the first one, then all with the next:

```ts
const drawings = features.flatMap((feature) =>
  drawFeature(style, feature, { scale }).map((drawing) => ({ feature, drawing })),
);
drawings.sort((a, b) => a.drawing.pass - b.drawing.pass);
```

## Look at the reports

A style can have a function that is not known here, or a filter that compares geometries. It is
not guessed: such a rule is left out, or a value is the one that the standard has. Only
`onReport` tells, so use it while you develop. [What is known](/packages/evaluate#what-is-not-known-is-not-guessed)
has the list.
