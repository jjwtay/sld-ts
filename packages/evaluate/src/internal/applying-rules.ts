import { valueOf } from "./expression.js";
import { fitsFilter } from "./filter.js";
import type { Pass, Rule } from "./parts.js";
import type { Scope } from "./scope.js";
import { isUnknown } from "./unknown.js";

/** Whether `rule` is for `scale`, of which the highest is not a part. */
function isAtScale(rule: Rule, scale: number | undefined): boolean {
  const { MinScaleDenominator: min = 0, MaxScaleDenominator: max = Infinity } = rule;
  return scale === undefined || (scale >= min && scale < max);
}

/**
 * The rules of `pass` that apply to the feature in `scope`, with their place in it. When it is not known
 * whether one does, those for the rest of the features do not.
 */
export function applyingRules(
  { rules, VendorOption = [] }: Pass,
  scope: Scope,
  onReport: (rule: number, message: string) => void,
): readonly (readonly [place: number, rule: Rule])[] {
  const evaluation = VendorOption.find(({ name }) => name === "ruleEvaluation");
  const isOnlyFirst = valueOf(evaluation, scope) === "first";
  const applying: [number, Rule][] = [];
  const forRest: [number, Rule][] = [];
  let isDecided = false;
  for (const [place, rule] of rules.entries()) {
    if (rule.kind === "OnlineResource") {
      onReport(place, `the rules are in another document: ${rule.href}`);
      isDecided = true;
    } else if (isAtScale(rule, scope.options.scale)) {
      if (rule.ElseFilter !== undefined) {
        forRest.push([place, rule]);
        continue;
      }
      const fits = rule.Filter === undefined || fitsFilter(rule.Filter, scope);
      if (isUnknown(fits)) {
        onReport(place, fits.cause);
      } else if (fits) {
        applying.push([place, rule]);
      }
      isDecided ||= fits !== false;
      if (isDecided && isOnlyFirst) {
        break;
      }
    }
  }
  return isDecided ? applying : forRest;
}
