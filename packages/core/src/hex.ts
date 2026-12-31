import type { Rgb } from "./frame.js";

/** Six-digit sRGB color. TypeScript only checks the prefix. */
type Hex = `#${string}`;

function parseHex(hex: Hex): Rgb {
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    throw new TypeError("Expected a six-digit hex color");
  }
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export { parseHex };
export type { Hex };
