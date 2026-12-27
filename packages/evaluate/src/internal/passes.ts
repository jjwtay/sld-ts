import type { Style } from "../types.js";
import type { Pass } from "./parts.js";

/** The passes of `style`, in the order of drawing. */
export function passesOf(style: Style): readonly Pass[] {
  if ("FeatureTypeStyle" in style) {
    return style.FeatureTypeStyle.map((pass) => ({
      ...pass,
      isForCoverages: false,
      rules: pass.Rule,
    }));
  }
  return style.items.map((item) => {
    switch (item.kind) {
      case "FeatureTypeStyle":
      case "CoverageStyle":
        return { ...item, isForCoverages: item.kind === "CoverageStyle", rules: item.items };
      case "OnlineResource":
        return { isForCoverages: false, rules: [item] };
    }
  });
}
