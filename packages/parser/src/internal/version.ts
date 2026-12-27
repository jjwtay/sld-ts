import {
  createElement,
  getAttributes,
  getChildren,
  getTagName,
  type XmlElement,
} from "@xmlez/adapter";

import { SE, SLD } from "./namespaces.js";
import { NotSldError } from "./not-sld.js";
import { rootNameOf } from "./root.js";

export type Version = "1.0.0" | "1.1.0";

/** The version of SLD that `root` has. Without one, a document that declares SE has 1.1.0. */
export function versionOf(root: XmlElement): Version {
  const { name, namespace } = rootNameOf(root);
  if (name !== "StyledLayerDescriptor" || namespace !== SLD) {
    throw new NotSldError(getTagName(root), "expected a StyledLayerDescriptor of the OGC");
  }
  const attributes = getAttributes(root);
  const { version } = attributes;
  if (version === undefined) {
    return Object.values(attributes).includes(SE) ? "1.1.0" : "1.0.0";
  }
  const [, minor] = /^\s*1\.([01])(?:\.\d+)?\s*$/.exec(version) ?? [];
  if (minor === undefined) {
    throw new NotSldError(getTagName(root), `expected SLD 1.0.0 or 1.1.0, got "${version}"`);
  }
  return minor === "0" ? "1.0.0" : "1.1.0";
}

/** `root` with `version`. */
export const withVersion = (root: XmlElement, version: Version): XmlElement =>
  createElement(getTagName(root), { ...getAttributes(root), version }, getChildren(root));
