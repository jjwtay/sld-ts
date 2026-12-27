import { evaluated } from "./expression.js";
import { isLike } from "./like.js";
import type { Expression, Filter } from "./parts.js";
import type { Scope } from "./scope.js";
import { isUnknown, Unknown } from "./unknown.js";
import { booleanOf, comparison, isKnown, type Scalar, textOf, type Value } from "./value.js";

type Result = boolean | Unknown;
type Comparison = NonNullable<Filter["comparisonOps"]>;
type Logic = NonNullable<Filter["logicOps"]>;
type Condition =
  | Comparison
  | Logic
  | NonNullable<Filter["spatialOps"]>
  | Extract<Expression, { readonly kind: "Function" }>;

/** What `fits` says of `values`, when all of them are known. */
function withKnown(
  values: readonly Value[],
  fits: (...values: readonly Scalar[]) => boolean,
): Result {
  return values.find(isUnknown) ?? fits(...values.filter(isKnown));
}

const ORDERS = {
  PropertyIsEqualTo: (order: number) => order === 0,
  PropertyIsLessThan: (order: number) => order < 0,
  PropertyIsGreaterThan: (order: number) => order > 0,
  PropertyIsLessThanOrEqualTo: (order: number) => order <= 0,
  PropertyIsGreaterThanOrEqualTo: (order: number) => order >= 0,
};

function compares(condition: Comparison, scope: Scope): Result {
  const valueOf = (expression: Expression | undefined): Value =>
    expression === undefined ? null : evaluated(expression, scope);
  switch (condition.kind) {
    case "PropertyIsNull":
      return withKnown(
        [valueOf({ ...condition.PropertyName, kind: "PropertyName" })],
        (value = null) => value === null,
      );
    case "PropertyIsBetween": {
      const { expression, LowerBoundary, UpperBoundary } = condition;
      const bounds = [LowerBoundary.expression, UpperBoundary.expression];
      return withKnown(
        [expression, ...bounds].map(valueOf),
        (value = null, low = null, high = null) => {
          const [from, to] = [comparison(value, low), comparison(value, high)];
          return from !== undefined && to !== undefined && from >= 0 && to <= 0;
        },
      );
    }
    case "PropertyIsLike": {
      const { PropertyName, Literal, wildCard, singleChar, escape, escapeChar } = condition;
      const signs = { any: wildCard, one: singleChar, escape: escape ?? escapeChar };
      const values = [
        valueOf({ ...PropertyName, kind: "PropertyName" }),
        valueOf({ ...Literal, kind: "Literal" }),
      ];
      return withKnown(
        values,
        (text = null, pattern = null) =>
          text !== null && isLike(textOf(text), textOf(pattern), signs),
      );
    }
    default: {
      const matchCase = "matchCase" in condition ? condition.matchCase : undefined;
      return withKnown(condition.expression.map(valueOf), (a = null, b = null) => {
        const order = comparison(a, b, matchCase);
        // What has no value differs from any other.
        return condition.kind === "PropertyIsNotEqualTo"
          ? order !== 0
          : order !== undefined && ORDERS[condition.kind](order);
      });
    }
  }
}

/** Whether all or one of `results` are true. One that is unknown only matters when the others do not decide. */
function combined(kind: "And" | "Or", results: readonly Result[]): Result {
  const deciding = kind === "Or";
  return results.includes(deciding) ? deciding : (results.find(isUnknown) ?? !deciding);
}

function fitsCondition(condition: Condition, scope: Scope): Result {
  switch (condition.kind) {
    case "And":
    case "Or":
      return combined(
        condition.kind,
        condition.items.map((item) => fitsCondition(item, scope)),
      );
    case "Not": {
      const { comparisonOps, spatialOps, logicOps } = condition;
      const called = "Function" in condition ? condition.Function : undefined;
      const inner =
        comparisonOps ??
        spatialOps ??
        logicOps ??
        (called === undefined ? undefined : ({ ...called, kind: "Function" } as const));
      const result = inner === undefined ? EMPTY : fitsCondition(inner, scope);
      return isUnknown(result) ? result : !result;
    }
    case "Function":
      return booleanOf(evaluated(condition, scope));
    case "Equals":
    case "Disjoint":
    case "Touches":
    case "Within":
    case "Overlaps":
    case "Crosses":
    case "Intersects":
    case "Contains":
    case "DWithin":
    case "Beyond":
    case "BBOX":
      return new Unknown(`the geometry is not compared, which "${condition.kind}" needs`);
    default:
      return compares(condition, scope);
  }
}

/** A condition that the parser did not read leaves an empty filter. */
const EMPTY = new Unknown("a filter is empty, so what it had was not read");

/** Whether the feature in `scope` fits `filter`. */
export function fitsFilter(filter: Filter, scope: Scope): Result {
  const ids = "_Id" in filter ? filter._Id : "FeatureId" in filter ? filter.FeatureId : undefined;
  if (ids !== undefined && ids.length > 0) {
    const id = String(scope.feature?.id ?? "");
    return ids.some((each) => ("fid" in each ? each.fid : "id" in each ? each.id : "") === id);
  }
  const condition = filter.comparisonOps ?? filter.spatialOps ?? filter.logicOps;
  return condition === undefined ? EMPTY : fitsCondition(condition, scope);
}
