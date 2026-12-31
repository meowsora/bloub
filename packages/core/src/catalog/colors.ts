import type { AvatarColors } from "../frame.js";
import { parseHex } from "../hex.js";
import type { Hex } from "../hex.js";
import { createLookup } from "./lookup.js";

type ColorId = (typeof PALETTE)[number]["id"];

/** A pair of colors for the body and the eyes. */
interface ColorOptions {
  readonly body: Hex;
  readonly eyes: Hex;
}

interface PaletteColor extends ColorOptions {
  readonly id: ColorId;
}

type ColorValue = ColorId | ColorOptions;

/** Achromatic body and eye colors in sRGB. */
const BLACK = "#000000";
const WHITE = "#ffffff";

/** Original swatch order, shared by all materials and the color picker. */
const PALETTE = [
  { id: "black", body: BLACK, eyes: WHITE },
  { id: "white", body: WHITE, eyes: BLACK },
  { id: "brown", body: "#a16c39", eyes: WHITE },
  { id: "red", body: "#fb2c3f", eyes: WHITE },
  { id: "orange", body: "#fe6a10", eyes: WHITE },
  { id: "amber", body: "#f69312", eyes: WHITE },
  { id: "green", body: "#13c16f", eyes: WHITE },
  { id: "turquoise", body: "#15b8a3", eyes: WHITE },
  { id: "blue", body: "#1e86fc", eyes: WHITE },
  { id: "purple", body: "#905afa", eyes: WHITE },
  { id: "pink", body: "#f93498", eyes: WHITE },
  { id: "gray", body: "#959595", eyes: WHITE },
] as const;

/** Preset colors. Materials can tune them to their finish. */
const COLORS: readonly PaletteColor[] = PALETTE;
/** Color of the default circle. Other shapes have their own colors. */
const DEFAULT_COLOR = "black" satisfies ColorId;

/** Find a preset by its ID. */
const findColor = createLookup(COLORS);

/** Identify a color by value. */
function colorKeyOf(value: ColorValue): string {
  return typeof value === "string" ? value : value.body + value.eyes;
}

function resolveColor(value: ColorValue): AvatarColors {
  const { body, eyes } = typeof value === "string" ? findColor(value) : value;
  return { body: parseHex(body), eyes: parseHex(eyes) };
}

export { COLORS, DEFAULT_COLOR, colorKeyOf, resolveColor };
export type { ColorId, PaletteColor, ColorOptions, ColorValue };
