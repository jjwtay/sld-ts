import type { StyledFeature } from "../../types.js";
import { Unknown } from "../unknown.js";
import type { Value } from "../value.js";
import type { SldFunction } from "./function.js";

const ofFeature =
  (result: (feature: StyledFeature) => Value): SldFunction =>
  (_args, { feature }) =>
    feature === undefined
      ? new Unknown("the type of the geometry depends on the feature")
      : result(feature);

/** The functions for the geometry of the feature, by their name in small letters. */
export const FEATURE_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  geometrytype: ofFeature(({ geometry }) => geometry?.type ?? null),
  dimension: ofFeature(({ geometry }) => {
    const { type } = geometry ?? {};
    if (type === undefined || type === "GeometryCollection") {
      return null;
    }
    return type.endsWith("Point") ? 0 : type.endsWith("LineString") ? 1 : 2;
  }),
  iscoverage: () => false,
};
