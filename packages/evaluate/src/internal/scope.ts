import type { DrawOptions, Style, StyledFeature } from "../types.js";

/** What a drawing can depend on besides the symbolizer. */
export interface Scope {
  /** None for a legend, which is for all features. */
  readonly feature: StyledFeature | undefined;
  readonly options: DrawOptions;
  /** Of the style. */
  readonly version: "1.0.0" | "1.1.0";
}

export const versionOf = (style: Style): Scope["version"] =>
  "FeatureTypeStyle" in style ? "1.0.0" : "1.1.0";
