import { isHex, rgb } from "../catalog/colors.js";
import type { Hex } from "../catalog/colors.js";
import type { Rgb } from "../drawing.js";

/** Normalized RGB channels or a six-digit sRGB hex color. */
type PaintColor = Rgb | Hex;

function validChannel(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function paintColor(value: PaintColor): Rgb {
  if (typeof value === "string" && isHex(value)) {
    return rgb(value);
  }
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    !validChannel(value[0]) ||
    !validChannel(value[1]) ||
    !validChannel(value[2])
  ) {
    throw new TypeError("Expected an RGB triple or a six-digit hex color");
  }
  return value;
}

export { paintColor };
export type { PaintColor };
