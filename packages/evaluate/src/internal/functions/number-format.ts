import { Unknown } from "../unknown.js";
import type { Value } from "../value.js";

/** `value` in a pattern of Java, such as `#,##0.00`. Patterns with signs of their own are not known. */
export function formattedNumber(pattern: string, value: number): Value {
  const [, whole, fraction = ""] = /^([#,]*0*|[#,]*[0,]*0)(?:\.(0*#*))?$/.exec(pattern) ?? [];
  if (whole === undefined || pattern === "" || !/^(?:[^,]*|.*,[#0]{3})$/.test(whole)) {
    return new Unknown(`the pattern "${pattern}" of numberFormat is not known`);
  }
  const digits = whole.replaceAll(/[^0]/g, "").length;
  const text = new Intl.NumberFormat("en-US", {
    useGrouping: whole.includes(","),
    minimumIntegerDigits: Math.max(1, digits),
    minimumFractionDigits: fraction.replaceAll("#", "").length,
    maximumFractionDigits: fraction.length,
    // Java rounds a half to the even number.
    roundingMode: "halfEven",
  }).format(value);
  return digits === 0 ? text.replace(/^(-?)0\./, "$1.") : text;
}
