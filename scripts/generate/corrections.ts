/**
 * The schemas in `schemas/` stay as published, and the types are generated from a corrected text. A
 * correction that no longer fits stops the generation, so that none outlives a change of the schema.
 */

/** One change to the text of a schema. */
export interface Correction {
  /** The URL of the schema to correct. */
  readonly location: string;
  /** The text that is replaced. */
  readonly find: string;
  readonly replace: string;
  /** How often the schema has it; 1 when left out. */
  readonly times?: number;
  /** Why the schema is not used as it is. */
  readonly reason: string;
}

/** The text of the schema at `location` with all `corrections`. */
export function corrected(
  location: string,
  schema: string,
  corrections: readonly Correction[],
): string {
  let text = schema;
  for (const { find, replace, times = 1, reason } of corrections) {
    const parts = text.split(find);
    if (parts.length - 1 !== times) {
      throw new Error(
        `${location} has changed: expected ${times} of "${find}", found ${parts.length - 1}. The correction was made because: ${reason}`,
      );
    }
    text = parts.join(replace);
  }
  return text;
}
