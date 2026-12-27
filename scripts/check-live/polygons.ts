type Position = readonly number[];
type Ring = readonly Position[];

/** The geometry of a feature of GeoJSON, of which only polygons are looked at. */
export interface Geometry {
  readonly type: string;
  readonly coordinates: unknown;
}

function polygonsOf({ type, coordinates }: Geometry): readonly (readonly Ring[])[] {
  if (type === "Polygon") {
    return [coordinates as readonly Ring[]];
  }
  return type === "MultiPolygon" ? (coordinates as readonly (readonly Ring[])[]) : [];
}

/** Where the edges of `rings` cross the parallel `y`, from west to east. */
const crossings = (rings: readonly Ring[], y: number): readonly number[] =>
  rings
    .flatMap((ring) =>
      ring.flatMap(([x1 = 0, y1 = 0], i) => {
        const [x2 = 0, y2 = 0] = ring[i + 1] ?? [x1, y1];
        return y1 > y === y2 > y ? [] : [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)];
      }),
    )
    .toSorted((a, b) => a - b);

export const contains = (geometry: Geometry, [x = 0, y = 0]: Position): boolean =>
  polygonsOf(geometry).some(
    (rings) => crossings(rings, y).filter((crossing) => crossing < x).length % 2 === 1,
  );

/** A point in the widest part of the largest polygon at the middle of its height, and that width. */
export function insideOf(geometry: Geometry): { point: Position; width: number } | undefined {
  const found = polygonsOf(geometry).flatMap((rings) => {
    const heights = (rings[0] ?? []).map(([, y = 0]) => y);
    const middle =
      (heights.reduce((a, b) => Math.min(a, b), Infinity) +
        heights.reduce((a, b) => Math.max(a, b), -Infinity)) /
      2;
    const ends = crossings(rings, middle);
    return ends.flatMap((west, i) => {
      const east = ends[i + 1];
      return i % 2 === 1 || east === undefined
        ? []
        : [{ point: [(west + east) / 2, middle], width: east - west }];
    });
  });
  return found.toSorted((a, b) => b.width - a.width)[0];
}
