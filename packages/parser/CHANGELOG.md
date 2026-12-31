# @sld-ts/parser

## 0.1.1

### Patch Changes

- 9bdd9e0: Count the elements with the same name in the `path` of a report or an error, also where elements of several kinds are in one array, such as the symbolizers of a rule. The second `LineSymbolizer` after a `PolygonSymbolizer` is now `LineSymbolizer[1]`, and was `LineSymbolizer[2]`. What is read and written stays the same.
- @sld-ts/sld100@0.1.1
  - @sld-ts/sld110@0.1.1

## 0.1.0

### Minor Changes

- 2d508f6: First release: types for SLD 1.0.0 and 1.1.0 with what servers add, a parser that reads and writes both, how a feature is drawn with a style, and legends with the colors of rasters.

### Patch Changes

- Updated dependencies [2d508f6]
  - @sld-ts/sld100@0.1.0
  - @sld-ts/sld110@0.1.0
