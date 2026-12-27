import { describe, expect, it } from "vitest";

import { corrected } from "../generate/corrections.ts";

const SCHEMA = '<element ref="Size"/><element ref="Rule"/><element ref="Rule"/>';
const REASON = "a server leaves it out";

describe("corrected", () => {
  it("replaces what a correction names, and leaves the rest", () => {
    const correction = {
      location: "http://w.example/a.xsd",
      find: 'ref="Size"',
      replace: 'ref="Size" minOccurs="0"',
      reason: REASON,
    };
    expect(corrected("a.xsd", SCHEMA, [correction])).toBe(
      SCHEMA.replace('ref="Size"', 'ref="Size" minOccurs="0"'),
    );
    expect(corrected("a.xsd", SCHEMA, [])).toBe(SCHEMA);
  });

  it("throws when the schema does not have it as often as expected", () => {
    const gone = {
      location: "http://w.example/a.xsd",
      find: 'ref="gone"',
      replace: "",
      reason: REASON,
    };
    expect(() => corrected("a.xsd", SCHEMA, [gone])).toThrow(
      'a.xsd has changed: expected 1 of "ref="gone"", found 0. The correction was made because: a server leaves it out',
    );
    const twice = {
      location: "http://w.example/a.xsd",
      find: 'ref="Rule"',
      replace: 'ref="temp"',
      reason: REASON,
    };
    expect(() => corrected("a.xsd", SCHEMA, [twice])).toThrow(/expected 1 .* found 2/);
    expect(corrected("a.xsd", SCHEMA, [{ ...twice, times: 2 }])).not.toContain("Rule");
  });
});
