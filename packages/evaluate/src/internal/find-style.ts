import type { StyledLayerDescriptor as Sld100 } from "@sld-ts/sld100";
import type { StyledLayerDescriptor as Sld110 } from "@sld-ts/sld110";

import type { Style } from "../types.js";

/** Which style of a document is meant. */
export interface StyleChoice {
  /** The name of the layer. Without it, the first layer that has a style is used. */
  readonly layer?: string;
  /** The name of the style. Without it, the default style of the layer is used, or else its first. */
  readonly style?: string;
}

function stylesOf(layer: NonNullable<(Sld100 | Sld110)["items"]>[number]): readonly Style[] {
  return layer.kind === "UserLayer"
    ? layer.UserStyle
    : (layer.items ?? []).filter((style) => style.kind === "UserStyle");
}

/**
 * Finds a style in a document.
 *
 * @param sld - The document, as `parseSld` of `@sld-ts/parser` gives it.
 * @param choice - The names of the layer and the style; see {@link StyleChoice}.
 * @returns The style, or `undefined` when the document does not have it. A `NamedStyle` is only a name of a
 * style that the server has.
 */
export function findStyle(
  sld: Sld100 | Sld110,
  { layer, style }: StyleChoice = {},
): Style | undefined {
  for (const each of sld.items ?? []) {
    const styles = stylesOf(each).filter(({ Name }) => style === undefined || Name === style);
    const found = styles.find(({ IsDefault }) => IsDefault === true) ?? styles[0];
    if (found !== undefined && (layer === undefined || each.Name === layer)) {
      return found;
    }
  }
  return undefined;
}
