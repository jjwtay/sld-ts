import type { IntervalColors, RampColors, RasterColor, RasterColors } from "@sld-ts/evaluate";

/** The first place in a list of `length` for which `fits`, which is so for all after it too. */
function firstPlace(length: number, fits: (place: number) => boolean): number {
  let [low, high] = [0, length];
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (fits(middle)) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }
  return low;
}

const between = (from: number, to: number, part: number): number => from + (to - from) * part;

const channelsOf = (color: string): readonly number[] =>
  [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

function mixed(from: RasterColor, to: RasterColor, part: number): RasterColor {
  const ends = channelsOf(to.color);
  const channels = channelsOf(from.color).map((channel, i) =>
    Math.round(between(channel, ends[i] ?? 0, part))
      .toString(16)
      .padStart(2, "0"),
  );
  return { color: `#${channels.join("")}`, opacity: between(from.opacity, to.opacity, part) };
}

function onRamp({ entries, curve }: RampColors, value: number): RasterColor | undefined {
  const next = firstPlace(entries.length, (i) => (entries[i]?.value ?? 0) > value);
  const [from, to] = [entries[next - 1], entries[next]];
  if (from === undefined || to === undefined || from.value === value) {
    return from ?? to;
  }
  const part = (value - from.value) / (to.value - from.value);
  return mixed(from, to, curve === "cosine" ? (1 - Math.cos(part * Math.PI)) / 2 : part);
}

function inInterval({ entries, boundary }: IntervalColors, value: number): RasterColor | undefined {
  const isBelow = (a: number, b: number) => a < b || (a === b && boundary === "below");
  const { [firstPlace(entries.length, (i) => isBelow(value, entries[i]?.to ?? Infinity))]: found } =
    entries;
  return found?.from !== undefined && isBelow(value, found.from) ? undefined : found;
}

/**
 * Finds the color for a value of a raster. It is quick, also for many colors, so it can be used for each
 * pixel.
 *
 * @param colors - The colors of the raster, such as those in `rasters` of a legend.
 * @param value - The value of the pixel.
 * @returns The color, or `undefined` when there is none for the value, so that nothing is drawn. A value
 * that stands for no data has to be left out before.
 */
export function rasterColor(colors: RasterColors, value: number): RasterColor | undefined {
  if (Number.isNaN(value)) {
    return undefined;
  }
  switch (colors.kind) {
    case "ramp":
      return onRamp(colors, value);
    case "intervals":
      return inInterval(colors, value);
    case "values": {
      const { entries } = colors;
      const found = entries[firstPlace(entries.length, (i) => (entries[i]?.value ?? 0) >= value)];
      return found?.value === value ? found : undefined;
    }
  }
}
