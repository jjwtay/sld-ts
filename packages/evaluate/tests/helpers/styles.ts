import { parseSld, type Sld } from "@sld-ts/parser";
import { saxAdapter } from "@xmlez/adapter-sax";

import {
  drawFeature,
  findStyle,
  type DrawOptions,
  type Drawing,
  type StyledFeature,
} from "../../src/index.js";

const OGC = 'xmlns:ogc="http://www.opengis.net/ogc" xmlns:xlink="http://www.w3.org/1999/xlink"';

/** SLD 1.0.0 with `content` in its only style. */
export const sld100 = (content: string): Sld =>
  parseSld(
    `<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" ${OGC} version="1.0.0"><NamedLayer><Name>a</Name><UserStyle>${content}</UserStyle></NamedLayer></StyledLayerDescriptor>`,
    saxAdapter,
  );

/** The same in SLD 1.1.0. */
export const sld110 = (content: string): Sld =>
  parseSld(
    `<s:StyledLayerDescriptor xmlns:s="http://www.opengis.net/sld" xmlns="http://www.opengis.net/se" ${OGC} version="1.1.0"><s:NamedLayer><Name>a</Name><s:UserStyle>${content
      .replaceAll("CssParameter", "SvgParameter")
      .replaceAll(
        "escape=",
        "escapeChar=",
      )}</s:UserStyle></s:NamedLayer></s:StyledLayerDescriptor>`,
    saxAdapter,
  );

export interface Drawn {
  readonly drawings: readonly Drawing[];
  readonly reports: readonly string[];
}

/** What is drawn of `feature` with the first style of `sld`. */
export function drawnWith(sld: Sld, feature: StyledFeature, options: DrawOptions = {}): Drawn {
  const style = findStyle(sld);
  if (style === undefined) {
    throw new Error("no style");
  }
  const reports: string[] = [];
  const drawings = drawFeature(style, feature, {
    ...options,
    onReport: ({ message }) => reports.push(message),
  });
  return { drawings, reports };
}

export const VERSIONS = [
  ["1.0.0", sld100],
  ["1.1.0", sld110],
] as const;

export const featureOf = (properties: Readonly<Record<string, unknown>>): StyledFeature => ({
  id: "roads.1",
  geometry: { type: "LineString" },
  properties,
});
