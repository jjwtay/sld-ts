import type { Style } from "../types.js";
import type { Pass } from "./parts.js";

/** The passes of `style` that are for features, with their place in it. Those for coverages have none. */
export function passesOf(style: Style): readonly (Pass | undefined)[] {
  if ("FeatureTypeStyle" in style) {
    return style.FeatureTypeStyle.map((pass) => ({ ...pass, rules: pass.Rule }));
  }
  return style.items.map((item) => {
    switch (item.kind) {
      case "FeatureTypeStyle":
        return { ...item, rules: item.items };
      case "OnlineResource":
        return { rules: [item] };
      case "CoverageStyle":
        return undefined;
    }
  });
}
