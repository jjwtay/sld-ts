import type { SldFunction } from "./function.js";
import { categorized, interpolated, type Pair, recoded } from "./lookup.js";
import { isUnknown, Unknown } from "../unknown.js";
import type { Value } from "../value.js";

/** `args` two by two. */
const pairsOf = (args: readonly Value[]): readonly Pair[] =>
  args.flatMap((data, i) => (i % 2 === 0 ? [[data, args[i + 1] ?? null] as const] : []));

/** The words at the end of `args` that are options, and the arguments before them. */
function splitOptions(args: readonly Value[], words: readonly string[]) {
  const isOption = (arg: Value) => typeof arg === "string" && words.includes(arg.toLowerCase());
  const count = args.toReversed().findIndex((arg) => !isOption(arg));
  const end = args.length - Math.max(count, 0);
  const options = args.slice(end).map((arg) => String(arg).toLowerCase());
  return { values: args.slice(0, end), options };
}

const recode: SldFunction = ([lookup = null, ...rest]) => recoded(lookup, pairsOf(rest));

const categorize: SldFunction = (args) => {
  const { values, options } = splitOptions(args, ["succeeding", "preceding"]);
  const [lookup = null, first = null, ...steps] = values;
  return categorized(
    lookup,
    first,
    pairsOf(steps),
    options.includes("preceding") ? "preceding" : "succeeding",
  );
};

const MODES = ["linear", "cosine", "cubic"];

const interpolate: SldFunction = (args) => {
  const { values, options } = splitOptions(args, ["numeric", "color", ...MODES]);
  const [lookup = null, ...points] = values;
  return interpolated(lookup, pairsOf(points), {
    method: options.includes("color") ? "color" : "numeric",
    mode: options.find((option) => MODES.includes(option)) ?? "linear",
  });
};

const env: SldFunction = ([name = null, otherwise = null], { options }) => {
  if (isUnknown(name)) {
    return name;
  }
  const { env: values = {} } = options;
  return Object.hasOwn(values, String(name)) ? (values[String(name)] ?? null) : otherwise;
};

const language: SldFunction = (_args, { options }) =>
  options.language ?? new Unknown('"language" is asked for, and is not in the options');

/** The functions that find a value, by their name in small letters. */
export const LOOKUP_FUNCTIONS: Readonly<Record<string, SldFunction>> = {
  recode,
  categorize,
  interpolate,
  env,
  language,
};
