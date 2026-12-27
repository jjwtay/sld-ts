/** A value or a condition that cannot be worked out. It goes through a calculation until it matters. */
export class Unknown {
  /** @param cause - Why, for a report. */
  constructor(readonly cause: string) {}
}

export const isUnknown = (value: unknown): value is Unknown => value instanceof Unknown;
