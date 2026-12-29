---
layout: home

hero:
  name: sld-ts
  text: Map styles for TypeScript
  tagline: Read styles in SLD 1.0.0 and 1.1.0, find out how a feature is drawn with them, and make their legends.
  image:
    src: /logo.svg
    alt: The logo of sld-ts, three stacked map layers, each in another style
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Try it
      link: /guide/try-it
    - theme: alt
      text: View on GitHub
      link: https://github.com/jjwtay/sld-ts

features:
  - title: Parse and build
    details: Both versions of SLD, with what GeoServer and MapServer add. What cannot be read is reported.
    link: /packages/parser
    linkText: "@sld-ts/parser"
  - title: Draw a feature
    details: Filters, scales, arithmetic and functions are worked out. You get lines, areas, symbols and labels as plain data, for any map.
    link: /packages/evaluate
    linkText: "@sld-ts/evaluate"
  - title: Legends and rasters
    details: An entry for each rule, and the color for each value of a raster, checked against the images of real servers.
    link: /packages/legend
    linkText: "@sld-ts/legend"
---
