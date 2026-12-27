import type { SldFunction } from "./function.js";

/** The functions for the geometry of the feature, by their name in small letters. */
export const FEATURE_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  geometrytype: (_args, { feature }) => feature.geometry?.type ?? null,
  dimension: (_args, { feature }) => {
    const { type } = feature.geometry ?? {};
    if (type === undefined || type === "GeometryCollection") {
      return null;
    }
    return type.endsWith("Point") ? 0 : type.endsWith("LineString") ? 1 : 2;
  },
  iscoverage: () => false,
};
