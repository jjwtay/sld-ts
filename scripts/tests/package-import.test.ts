import { describe, expect, it } from "vitest";

import { usePackageImport } from "../generate/package-import.ts";

describe("usePackageImport", () => {
  it("replaces the relative import of the types module with the package name", () => {
    const code =
      'import type * as $sld100 from "../../../sld100/src/generated/sld100.js";\nexport {};\n';
    expect(
      usePackageImport(code, "../../../sld100/src/generated/sld100.js", "@sld-ts/sld100"),
    ).toBe('import type * as $sld100 from "@sld-ts/sld100";\nexport {};\n');
  });

  it("throws when the import is missing", () => {
    expect(() => usePackageImport("export {};\n", "./types.js", "@sld-ts/sld100")).toThrow(
      /expected exactly one import of "\.\/types\.js", found 0/,
    );
  });

  it("throws when the import appears more than once", () => {
    const line = 'import type * as $a from "./types.js";\n';
    expect(() => usePackageImport(line + line, "./types.js", "@sld-ts/sld100")).toThrow(/found 2/);
  });
});
