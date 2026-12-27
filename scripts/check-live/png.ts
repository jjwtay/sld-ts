import { inflateSync } from "node:zlib";

/** The colors of the pixels of an image. */
export interface Image {
  readonly width: number;
  readonly height: number;
  /** Red, green, blue and opacity of a pixel, each from 0 to 255. */
  readonly pixelAt: (x: number, y: number) => readonly number[];
}

const HEADER = 8;
/** The bytes of a pixel, by the kind of color: gray, red-green-blue, one of a palette, or with opacity. */
const CHANNELS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function chunksOf(file: Buffer): ReadonlyMap<string, Buffer> {
  const chunks = new Map<string, Buffer>();
  for (let at = HEADER; at < file.length;) {
    const length = file.readUInt32BE(at);
    const type = file.toString("latin1", at + 4, at + 8);
    const data = file.subarray(at + 8, at + 8 + length);
    chunks.set(type, Buffer.concat([chunks.get(type) ?? Buffer.alloc(0), data]));
    at += length + 12;
  }
  return chunks;
}

function paeth(left: number, up: number, corner: number): number {
  const guess = left + up - corner;
  const [a, b, c] = [left, up, corner].map((each) => Math.abs(guess - each)) as [
    number,
    number,
    number,
  ];
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

/** The bytes of all rows, without the filters that make them smaller. */
function unfiltered(data: Buffer, rowBytes: number, pixelBytes: number): Buffer {
  const rows = data.length / (rowBytes + 1);
  const result = Buffer.alloc(rows * rowBytes);
  for (let row = 0; row < rows; row += 1) {
    const filter = data[row * (rowBytes + 1)];
    for (let i = 0; i < rowBytes; i += 1) {
      const at = row * rowBytes + i;
      const left = i < pixelBytes ? 0 : (result[at - pixelBytes] ?? 0);
      const up = result[at - rowBytes] ?? 0;
      const corner = i < pixelBytes ? 0 : (result[at - rowBytes - pixelBytes] ?? 0);
      const added = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter ?? 0] ?? 0;
      result[at] = (data[row * (rowBytes + 1) + 1 + i] ?? 0) + added;
    }
  }
  return result;
}

/** Reads the PNG images that map servers send: not interlaced, with at most 8 bits for a channel. */
export function readPng(file: Buffer): Image {
  const chunks = chunksOf(file);
  const header = chunks.get("IHDR");
  const data = chunks.get("IDAT");
  if (header === undefined || data === undefined) {
    throw new Error("is no PNG image");
  }
  const [width, height] = [header.readUInt32BE(0), header.readUInt32BE(4)];
  const [bits = 0, kind = 0, , , interlaced = 0] = header.subarray(8);
  const channels = CHANNELS[kind];
  if (channels === undefined || bits > 8 || interlaced !== 0) {
    throw new Error("is a PNG image of a kind that is not read");
  }
  const rowBytes = Math.ceil((width * channels * bits) / 8);
  const bytes = unfiltered(inflateSync(data), rowBytes, Math.ceil((channels * bits) / 8));
  const [palette, opacities] = [chunks.get("PLTE"), chunks.get("tRNS")];
  const channelAt = (x: number, y: number, channel: number): number => {
    const bit = (x * channels + channel) * bits;
    const byte = bytes[y * rowBytes + (bit >> 3)] ?? 0;
    return (byte >> (8 - bits - (bit % 8))) & (2 ** bits - 1);
  };
  const pixelAt = (x: number, y: number): readonly number[] => {
    const own = Array.from({ length: channels }, (_, channel) => channelAt(x, y, channel));
    const [first = 0] = own;
    if (kind === 3) {
      const color = palette?.subarray(first * 3, first * 3 + 3) ?? [];
      return [...color, opacities?.[first] ?? 255];
    }
    const gray = (first * 255) / (2 ** bits - 1);
    return kind === 0 || kind === 4 ? [gray, gray, gray, own[1] ?? 255] : [...own, 255].slice(0, 4);
  };
  return { width, height, pixelAt };
}
