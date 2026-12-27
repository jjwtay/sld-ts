import type { DrawOptions, StyledFeature } from "../types.js";

/** What a drawing can depend on besides the symbolizer. */
export interface Scope {
  readonly feature: StyledFeature;
  readonly options: DrawOptions;
  /** Of the style. */
  readonly version: "1.0.0" | "1.1.0";
}
