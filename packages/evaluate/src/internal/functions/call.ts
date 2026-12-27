import type { Scope } from "../scope.js";
import { Unknown } from "../unknown.js";
import type { Value } from "../value.js";
import { CONDITION_FUNCTIONS } from "./condition-functions.js";
import { FEATURE_FUNCTIONS } from "./feature-functions.js";
import type { SldFunction } from "./function.js";
import { LOOKUP_FUNCTIONS } from "./lookup-functions.js";
import { NUMBER_FUNCTIONS } from "./number-functions.js";
import { TEXT_FUNCTIONS } from "./text-functions.js";

const FUNCTIONS: ReadonlyMap<string, SldFunction> = new Map(
  Object.entries({
    ...CONDITION_FUNCTIONS,
    ...FEATURE_FUNCTIONS,
    ...LOOKUP_FUNCTIONS,
    ...NUMBER_FUNCTIONS,
    ...TEXT_FUNCTIONS,
  }),
);

/** The result of the function `name` of GeoServer, which does not look at capitals. */
export function called(name: string, args: readonly Value[], scope: Scope): Value {
  const known = FUNCTIONS.get(name.toLowerCase());
  return known === undefined
    ? new Unknown(`the function "${name}" is not known`)
    : known(args, scope);
}
