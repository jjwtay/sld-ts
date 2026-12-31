---
"@sld-ts/parser": patch
---

Count the elements with the same name in the `path` of a report or an error, also where elements of several kinds are in one array, such as the symbolizers of a rule. The second `LineSymbolizer` after a `PolygonSymbolizer` is now `LineSymbolizer[1]`, and was `LineSymbolizer[2]`. What is read and written stays the same.
