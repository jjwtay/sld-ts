/** An expression in a text, without the signs around it. */
export interface Embedded {
  readonly cql: string;
}

/** Text, one of the signs that are escaped, or an expression, which can have a `}` in quotes. */
const PART = /\\([$}\\])|\$\{((?:'[^']*'|"[^"]*"|[^'"}])*)\}|([^\\$]+|[\\$])/g;

/** The pieces of `text`, in which GeoServer can have expressions, such as `${env('low', 3)}`. */
export function textParts(text: string): readonly (string | Embedded)[] {
  if (!text.includes("${")) {
    return [text];
  }
  return Array.from(text.matchAll(PART), ([, escaped, cql, plain = ""]) =>
    cql === undefined ? (escaped ?? plain) : { cql },
  );
}
