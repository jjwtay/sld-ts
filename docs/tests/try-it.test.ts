import { describe, expect, it } from "vitest";

import { draw } from "../guide/draw.ts";
import { SAMPLES } from "../guide/samples.ts";

const [areas] = SAMPLES;

describe("the page to try styles", () => {
  it.each(SAMPLES)("draws a map and a legend, and nothing is reported: $title", (sample) => {
    const { map, legend, reports } = draw(sample, sample.sld);
    expect(reports).toEqual([]);
    expect(map.match(/<(?:polygon|polyline|circle|rect)/g)?.length).toBeGreaterThanOrEqual(4);
    expect(legend.length).toBeGreaterThan(0);
    expect(legend.every(({ title }) => title !== "")).toBe(true);
  });

  it("tells what is wrong with a style, and goes on", () => {
    expect(areas && draw(areas, "<nothing").reports).toHaveLength(1);
    expect(areas && draw(areas, "").map).toBe("");
  });

  it("does not take over what a reader types as part of the page", () => {
    const attack = `&quot;/&gt;&lt;img src=x onerror=alert(1)&gt;`;
    const xml = areas?.sld
      .replaceAll("#a5d29a", attack)
      .replaceAll("<ogc:PropertyName>name</ogc:PropertyName>", attack);
    const result = areas && draw(areas, xml ?? "");
    const shown = `${result?.map}${result?.legend.map(({ svg }) => svg).join("")}`;
    expect(shown).toContain("onerror");
    expect(shown).not.toContain("<img");
  });
});
