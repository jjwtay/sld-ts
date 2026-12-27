/** What is generated: a types module and a parser module for each version of SLD. */
import type { Correction } from "./corrections.ts";
import { GEOMETRY_100, GEOMETRY_110 } from "./geometry-corrections.ts";
import { SERVERS_100, SERVERS_110 } from "./server-corrections.ts";

/** A schema to generate types and a parser from. */
export interface GenerateTarget {
  /** What `npm run generate` can be given to generate only this. */
  readonly name: string;
  /** The URL of the schema, which is read from `schemas/`. */
  readonly schema: string;
  /** The changes to the text of the schemas; see `corrections.ts`. */
  readonly corrections: readonly Correction[];
  /** Where the types are written, relative to the repository root. */
  readonly types: string;
  /** The package that has the types. */
  readonly typesPackage: string;
  /** Where the parser is written, relative to the repository root. */
  readonly parser: string;
  /** The warnings of the schema that are accepted; see `warnings.ts`. */
  readonly knownWarnings: readonly string[];
}

/** A literal can have elements in it, which no style of the samples has. Its text is kept. */
const LITERAL =
  'complexType "LiteralType": mixed content in an extension is not supported; text between child elements is not modelled';

export const TARGETS: readonly GenerateTarget[] = [
  {
    name: "sld100",
    schema: "http://schemas.opengis.net/sld/1.0.0/StyledLayerDescriptor.xsd",
    corrections: [...GEOMETRY_100, ...SERVERS_100],
    types: "packages/sld100/src/generated/sld100.ts",
    typesPackage: "@sld-ts/sld100",
    parser: "packages/parser/src/generated/sld100.xml.ts",
    knownWarnings: [LITERAL],
  },
  {
    name: "sld110",
    schema: "http://schemas.opengis.net/sld/1.1.0/StyledLayerDescriptor.xsd",
    corrections: [...GEOMETRY_110, ...SERVERS_110],
    types: "packages/sld110/src/generated/sld110.ts",
    typesPackage: "@sld-ts/sld110",
    parser: "packages/parser/src/generated/sld110.xml.ts",
    knownWarnings: [LITERAL],
  },
];

/** The targets called `names`, or all of them when there are none. Throws on a name no target has. */
export function selectTargets(names: readonly string[]): readonly GenerateTarget[] {
  const all = TARGETS.map(({ name }) => name);
  const unknown = names.find((name) => !all.includes(name));
  if (unknown !== undefined) {
    throw new Error(`Unknown target "${unknown}": expected one of ${all.join(", ")}`);
  }
  return names.length === 0 ? TARGETS : TARGETS.filter(({ name }) => names.includes(name));
}
