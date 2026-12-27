import {
  createElement,
  getAttributes,
  getChildren,
  getTagName,
  isXmlText,
  type XmlElement,
} from "@xmlez/adapter";

const localNameOf = (tagName: string): string => tagName.slice(tagName.indexOf(":") + 1);

/** `element` with each child element that has one of `names` replaced by what `change` gives for it. */
function withChildren(
  element: XmlElement,
  names: readonly string[],
  change: (child: XmlElement) => XmlElement,
): XmlElement {
  const children = getChildren(element).map((child) =>
    !isXmlText(child) && names.includes(localNameOf(getTagName(child))) ? change(child) : child,
  );
  return createElement(getTagName(element), getAttributes(element), children);
}

/** `style` with its `IsDefault` in its own namespace, by giving it the prefix of the style. */
function withDefaultInSld(style: XmlElement): XmlElement {
  const tagName = getTagName(style);
  const prefix = tagName.slice(0, tagName.indexOf(":") + 1);
  return withChildren(style, ["IsDefault"], (child) =>
    createElement(`${prefix}IsDefault`, getAttributes(child), getChildren(child)),
  );
}

/**
 * `root` with each `IsDefault` in the namespace of SLD. MapServer writes it in that of SE in version
 * 1.1.0, for each layer with several styles, and it tells which of them is used.
 */
export const withDefaultStyles = (root: XmlElement): XmlElement =>
  withChildren(root, ["NamedLayer", "UserLayer"], (layer) =>
    withChildren(layer, ["UserStyle"], withDefaultInSld),
  );
