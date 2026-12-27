import { describe, expect, it } from "vitest";

import type { DrawOptions } from "../src/index.js";
import { drawnWith, featureOf, VERSIONS } from "./helpers/styles.js";

const FILL = "<PolygonSymbolizer><Fill/></PolygonSymbolizer>";
const rule = (content: string) => `<Rule>${content}${FILL}</Rule>`;
const pass = (...rules: readonly string[]) =>
  `<FeatureTypeStyle>${rules.join("")}</FeatureTypeStyle>`;
const inclusionOf = (where: string) => `<VendorOption name="inclusion">${where}</VendorOption>`;
const passFor = (type: string) =>
  `<FeatureTypeStyle><FeatureTypeName>${type}</FeatureTypeName>${rule("")}</FeatureTypeStyle>`;
const filter = (content: string) => `<ogc:Filter>${content}</ogc:Filter>`;
const property = (name: string) => `<ogc:PropertyName>${name}</ogc:PropertyName>`;
const literal = (value: string) => `<ogc:Literal>${value}</ogc:Literal>`;
const compare = (operator: string, name: string, value: string) =>
  `<ogc:PropertyIs${operator}>${property(name)}${literal(value)}</ogc:PropertyIs${operator}>`;
const like = (pattern: string) =>
  `<ogc:PropertyIsLike wildCard="*" singleChar="." escape="!">${property("name")}${literal(pattern)}</ogc:PropertyIsLike>`;

describe.each(VERSIONS)("the rules of a style of version %s", (_, sldOf) => {
  /** Where the feature is drawn, as `pass.rule`. */
  const drawn = (
    content: string,
    properties: Readonly<Record<string, unknown>> = {},
    options?: DrawOptions,
  ) => {
    const { drawings, reports } = drawnWith(sldOf(content), featureOf(properties), options);
    return { at: drawings.map((drawing) => `${drawing.pass}.${drawing.rule}`), reports };
  };
  const isDrawn = (condition: string, properties: Readonly<Record<string, unknown>>) => {
    const { at, reports } = drawn(pass(rule(filter(condition))), properties);
    expect(reports).toEqual([]);
    return at.length === 1;
  };

  it("all apply that fit, in the order of drawing, with the pass they are in", () => {
    const style =
      pass(rule(""), rule(filter(compare("EqualTo", "type", "road"))), rule("")) + pass(rule(""));
    expect(drawn(style, { type: "road" })).toEqual({
      at: ["0.0", "0.1", "0.2", "1.0"],
      reports: [],
    });
    expect(drawn(style, { type: "rail" }).at).toEqual(["0.0", "0.2", "1.0"]);
  });

  it("apply from the lowest scale up to the highest, which is not a part of it", () => {
    const style = pass(
      rule(
        "<MinScaleDenominator>100</MinScaleDenominator><MaxScaleDenominator>1000</MaxScaleDenominator>",
      ),
    );
    const at = (scale: number) => drawn(style, {}, { scale }).at.length;
    expect([99, 100, 999, 1000].map(at)).toEqual([0, 1, 1, 0]);
    expect(drawn(style).at).toHaveLength(1);
  });

  it("can be for the rest, within their own pass and at the same scale", () => {
    const style =
      pass(
        rule(
          `${filter(compare("EqualTo", "type", "road"))}<MaxScaleDenominator>1000</MaxScaleDenominator>`,
        ),
        rule("<ElseFilter/>"),
      ) + pass(rule("<ElseFilter/>"));
    expect(drawn(style, { type: "road" }, { scale: 10 }).at).toEqual(["0.0", "1.0"]);
    expect(drawn(style, { type: "road" }, { scale: 5000 }).at).toEqual(["0.1", "1.0"]);
    expect(drawn(style, { type: "rail" }, { scale: 10 }).at).toEqual(["0.1", "1.0"]);
  });

  it("can end with the first that fits, an option of GeoServer", () => {
    const style = `<FeatureTypeStyle>${rule("")}${rule("")}<VendorOption name="ruleEvaluation">first</VendorOption></FeatureTypeStyle>`;
    expect(drawn(style).at).toEqual(["0.0"]);
  });

  it("leave out what is only for the legend, an option of GeoServer", () => {
    const symbols = ["legendOnly", "mapOnly", "normal"].map(
      (where) => `<PolygonSymbolizer><Fill/>${inclusionOf(where)}</PolygonSymbolizer>`,
    );
    const { drawings } = drawnWith(sldOf(pass(`<Rule>${symbols.join("")}</Rule>`)), featureOf({}));
    expect(drawings.map(({ options }) => options["inclusion"])).toEqual(["mapOnly", "normal"]);
    const rules = `<Rule>${FILL}${inclusionOf("legendOnly")}</Rule>${rule("<ElseFilter/>")}`;
    expect(drawn(pass(rules)).at).toEqual(["0.1"]);
    expect(
      drawn(`<FeatureTypeStyle>${rule("")}${inclusionOf("legendOnly")}</FeatureTypeStyle>`).at,
    ).toEqual([]);
  });

  it("can be for a type of feature", () => {
    const style = ["roads", "rails", "Feature"].map(passFor).join("");
    expect(drawn(style, {}, { typeName: "topp:roads" }).at).toEqual(["0.0", "2.0"]);
    expect(drawn(style).at).toEqual(["0.0", "1.0", "2.0"]);
  });

  it("are left out when GeoServer changes the features first", () => {
    const style = `<FeatureTypeStyle><Transformation><ogc:Function name="vec:Heatmap"/></Transformation>${rule("")}</FeatureTypeStyle>`;
    expect(drawn(style)).toEqual({ at: [], reports: [expect.stringContaining("vec:Heatmap")] });
  });

  describe("a filter", () => {
    it("compares numbers as numbers, also when they are texts", () => {
      expect(isDrawn(compare("GreaterThan", "lanes", "9"), { lanes: 10 })).toBe(true);
      expect(isDrawn(compare("GreaterThan", "lanes", "9"), { lanes: "10" })).toBe(true);
      expect(isDrawn(compare("GreaterThanOrEqualTo", "lanes", "10.0"), { lanes: 10 })).toBe(true);
      expect(isDrawn(compare("LessThan", "lanes", "10"), { lanes: 10 })).toBe(false);
      expect(isDrawn(compare("LessThanOrEqualTo", "lanes", "10"), { lanes: 10 })).toBe(true);
      expect(isDrawn(compare("EqualTo", "lanes", "4.0"), { lanes: 4 })).toBe(true);
    });

    it("compares texts as texts, so that codes differ", () => {
      expect(isDrawn(compare("EqualTo", "code", "7"), { code: "007" })).toBe(false);
      expect(isDrawn(compare("LessThan", "date", "2026-12-27"), { date: "2026-02-01" })).toBe(true);
      expect(isDrawn(compare("EqualTo", "open", "true"), { open: true })).toBe(true);
    });

    it("has nothing equal to a value that is not there", () => {
      expect(isDrawn(compare("EqualTo", "type", "road"), { type: null })).toBe(false);
      expect(isDrawn(compare("LessThan", "type", "5"), { type: null })).toBe(false);
      expect(isDrawn(compare("NotEqualTo", "type", "road"), { type: null })).toBe(true);
      const isNull = `<ogc:PropertyIsNull>${property("type")}</ogc:PropertyIsNull>`;
      expect(isDrawn(isNull, { type: null })).toBe(true);
      expect(isDrawn(isNull, { type: "" })).toBe(false);
    });

    it("has ranges with both ends", () => {
      const between = `<ogc:PropertyIsBetween>${property("n")}<ogc:LowerBoundary>${literal("1")}</ogc:LowerBoundary><ogc:UpperBoundary>${literal("3")}</ogc:UpperBoundary></ogc:PropertyIsBetween>`;
      expect([0, 1, 3, 4].map((n) => isDrawn(between, { n }))).toEqual([false, true, true, false]);
    });

    it("has patterns", () => {
      for (const [pattern, name, fits] of [
        ["high*", "highway", true],
        ["high*", "a highway", false],
        ["*way*", "a highway 5", true],
        ["h.gh", "high", true],
        ["a!*", "a*", true],
        ["a!*", "ab", false],
        ["(a)+", "(a)+", true],
        ["*a*a*a*a*a*a*a*b", "a".repeat(5000), false],
      ] as const) {
        expect(isDrawn(like(pattern), { name })).toBe(fits);
      }
    });

    it("combines conditions", () => {
      const [road, big] = [compare("EqualTo", "type", "road"), compare("GreaterThan", "n", "2")];
      expect(isDrawn(`<ogc:And>${road}${big}</ogc:And>`, { type: "road", n: 1 })).toBe(false);
      expect(isDrawn(`<ogc:Or>${road}${big}</ogc:Or>`, { type: "road", n: 1 })).toBe(true);
      expect(isDrawn(`<ogc:Not>${road}</ogc:Not>`, { type: "road" })).toBe(false);
    });

    it("can name features", () => {
      expect(isDrawn('<ogc:FeatureId fid="roads.1"/>', {})).toBe(true);
      expect(isDrawn('<ogc:FeatureId fid="roads.2"/>', {})).toBe(false);
    });

    it("finds a property with the prefix of a namespace", () => {
      expect(isDrawn(compare("EqualTo", "topp:type", "road"), { type: "road" })).toBe(true);
    });
  });

  describe("a filter that cannot be worked out", () => {
    const within = `<ogc:Within>${property("geom")}<g:Point xmlns:g="http://www.opengis.net/gml"/></ogc:Within>`;
    const road = compare("EqualTo", "type", "road");

    it("is reported and does not apply, nor do the rules for the rest", () => {
      expect(drawn(pass(rule(filter(within)), rule("<ElseFilter/>"), rule("")))).toEqual({
        at: ["0.2"],
        reports: [expect.stringContaining("Within")],
      });
    });

    it("applies or not when the other conditions decide it", () => {
      const both = (name: string) => filter(`<ogc:${name}>${within}${road}</ogc:${name}>`);
      expect(drawn(pass(rule(both("Or"))), { type: "road" }).at).toEqual(["0.0"]);
      expect(drawn(pass(rule(both("And")), rule("<ElseFilter/>")), { type: "rail" }).at).toEqual([
        "0.1",
      ]);
      expect(drawn(pass(rule(filter(`<ogc:Not>${within}</ogc:Not>`)))).at).toEqual([]);
    });

    it("can be an empty one, which had a condition that was not read", () => {
      expect(drawn(pass(rule(filter(""))))).toEqual({
        at: [],
        reports: [expect.stringContaining("empty")],
      });
    });

    it("can have a function or a property that is not known", () => {
      const unknown = `<ogc:PropertyIsEqualTo><ogc:Function name="magic"/>${literal("1")}</ogc:PropertyIsEqualTo>`;
      expect(drawn(pass(rule(filter(unknown))))).toEqual({
        at: [],
        reports: [expect.stringContaining("magic")],
      });
      expect(drawn(pass(rule(filter(road))), { Type: "road" })).toEqual({
        at: [],
        reports: [expect.stringContaining('"type"')],
      });
    });
  });
});
