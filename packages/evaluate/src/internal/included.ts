import type { NamedParameter, Pass, Rule } from "./parts.js";

/** What is not for the map, and not for the legend. */
const LEFT_OUT = { map: "legendonly", legend: "maponly" };

/** Whether `part` of a style is for the map or the legend, for which GeoServer has the option `inclusion`. */
export function isIncluded(
  { VendorOption = [] }: { readonly VendorOption?: readonly NamedParameter[] },
  where: keyof typeof LEFT_OUT,
): boolean {
  const option = VendorOption.find(({ name }) => name === "inclusion");
  return !option?.content?.some(
    (text) => typeof text === "string" && text.trim().toLowerCase() === LEFT_OUT[where],
  );
}

/** Whether `rule` is for `scale`, of which the highest is not a part. */
export function isAtScale(rule: Rule, scale: number | undefined): boolean {
  const { MinScaleDenominator: min = 0, MaxScaleDenominator: max = Infinity } = rule;
  return scale === undefined || (scale >= min && scale < max);
}

/** Whether `pass` is for the features of the type `typeName`. `Feature` is any type. */
export function isForType({ FeatureTypeName }: Pass, typeName: string | undefined): boolean {
  const [own, wanted] = [FeatureTypeName, typeName].map((name) =>
    name?.trim().toLowerCase().split(":").at(-1),
  );
  return !own || wanted === undefined || own === "feature" || own === wanted;
}
