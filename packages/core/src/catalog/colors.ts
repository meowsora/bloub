import type { AvatarColors, Rgb } from "../drawing.js";
import { createLookup } from "./lookup.js";

/** Palette selected by the host application. */
type Theme = "light" | "dark";

type Hex = `#${string}`;

type ColorId = (typeof palette)[number]["id"];

interface PaletteColor extends Readonly<Record<Theme, Hex>> {
  readonly id: ColorId;
}

/** Achromatic body and eye colors in sRGB. */
const BLACK = "#000000";
const WHITE = "#ffffff";

/** Original swatch order, shared by all materials and the color picker. */
const palette = [
  { id: "ink", light: BLACK, dark: WHITE },
  { id: "brown", light: "#a16c39", dark: "#a36e3a" },
  { id: "red", light: "#fb2c3f", dark: "#fe3342" },
  { id: "orange", light: "#fe6a10", dark: "#fd690d" },
  { id: "amber", light: "#f69312", dark: "#f79411" },
  { id: "green", light: "#13c16f", dark: "#13c16f" },
  { id: "turquoise", light: "#15b8a3", dark: "#15baa6" },
  { id: "blue", light: "#1e86fc", dark: "#1f87fc" },
  { id: "purple", light: "#905afa", dark: "#935efd" },
  { id: "pink", light: "#f93498", dark: "#fd369b" },
  { id: "gray", light: "#959595", dark: "#777777" },
] as const;

/** Body colors with light and dark theme variants. */
const COLORS: readonly PaletteColor[] = palette;
/** Color of the default circle. Other shapes have their own colors. */
const DEFAULT_COLOR = "ink" satisfies ColorId;
/** Private palette key for theme variants. */
const CUSTOM = Symbol("color");
/** Resolve preset colors once for each theme. */
const findColor = createLookup(
  COLORS.map(({ id, light, dark }) => ({
    id,
    light: preset(light),
    dark: preset(dark),
  })),
);

function rgb(hex: Hex): Rgb {
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    throw new TypeError("Expected a six-digit hex color");
  }
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function preset(hex: Hex): AvatarColors {
  return { body: rgb(hex), eyes: hex === WHITE ? [0, 0, 0] : [1, 1, 1] };
}

type ColorRoles = Partial<Record<keyof AvatarColors, Hex>>;

interface ColorOptions extends ColorRoles {
  readonly name?: string;
  readonly body: Hex;
  readonly dark?: ColorRoles;
}

interface CustomColor {
  readonly name: string;
  readonly [CUSTOM]: Readonly<Record<Theme, AvatarColors>>;
}

type ColorValue = ColorId | Hex | CustomColor;

function isHex(value: ColorId | Hex): value is Hex {
  return value.startsWith("#");
}

/** Pick the higher-contrast eye color using relative luminance in linear RGB. */
function contrast(body: Rgb): Rgb {
  const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const y = 0.2126 * linear(body[0]) + 0.7152 * linear(body[1]) + 0.0722 * linear(body[2]);
  return (y + 0.05) ** 2 > 0.05 * 1.05 ? [0, 0, 0] : [1, 1, 1];
}

function customPalette({ body, eyes }: ColorOptions): AvatarColors {
  const color = rgb(body);
  return { body: color, eyes: eyes === undefined ? contrast(color) : rgb(eyes) };
}

function defineColor(options: ColorOptions): CustomColor {
  const light = customPalette(options);
  const dark = options.dark ? customPalette({ ...options, ...options.dark }) : light;
  return { name: options.name ?? "custom", [CUSTOM]: { light, dark } };
}

function resolveColor(value: ColorValue, theme: Theme): AvatarColors {
  if (typeof value !== "string") {
    return value[CUSTOM][theme];
  }
  return isHex(value) ? customPalette({ body: value }) : findColor(value)[theme];
}

export { COLORS, DEFAULT_COLOR, defineColor, resolveColor };
export type { Theme, ColorId, PaletteColor, ColorOptions, CustomColor, ColorValue };
