import type { AvatarColors, Rgb } from "../drawing.js";
import { checkDefinition, checkFields } from "../validation.js";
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
/** Private palette key and supported color names for each theme. */
const CUSTOM = Symbol("color");
const ROLES = ["body", "eyes"] as const;
/** Resolve preset colors once for each theme. */
const findColor = createLookup(
  COLORS.map(({ id, light, dark }) => ({
    id,
    light: preset(light),
    dark: preset(dark),
  })),
);

function rgb(hex: Hex): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** A material receives the same colors as other avatars using this palette. */
function freezeColors(body: Rgb, eyes: Rgb): AvatarColors {
  return Object.freeze({ body: Object.freeze(body), eyes: Object.freeze(eyes) });
}

function preset(hex: Hex): AvatarColors {
  return freezeColors(rgb(hex), rgb(hex === WHITE ? BLACK : WHITE));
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

function isHex(value: unknown): value is Hex {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

/** Pick the higher-contrast eye color using relative luminance in linear RGB. */
function contrast(body: Rgb): Rgb {
  const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const y = 0.2126 * linear(body[0]) + 0.7152 * linear(body[1]) + 0.0722 * linear(body[2]);
  return rgb((y + 0.05) ** 2 > 0.05 * 1.05 ? BLACK : WHITE);
}

function customPalette({ body, eyes }: ColorOptions): AvatarColors {
  if (!isHex(body) || (eyes !== undefined && !isHex(eyes))) {
    throw new TypeError("Expected a six-digit hex color");
  }
  const color = rgb(body);
  return freezeColors(color, eyes === undefined ? contrast(color) : rgb(eyes));
}

function defineColor(options: ColorOptions): CustomColor {
  checkDefinition(options, [...ROLES, "dark", "name"], "color");
  if (options.dark !== undefined) {
    checkFields(options.dark, ROLES, "dark");
  }
  const light = customPalette(options);
  const dark = options.dark ? customPalette({ ...options, ...options.dark }) : light;
  const colors = { light, dark };
  return Object.freeze({ name: options.name ?? "custom", [CUSTOM]: colors });
}

function resolveColor(value: ColorValue, theme: Theme): AvatarColors | undefined {
  if (typeof value === "string") {
    return isHex(value) ? customPalette({ body: value }) : findColor(value)?.[theme];
  }
  return value?.[CUSTOM]?.[theme];
}

function sameColors(a: AvatarColors, b: AvatarColors) {
  return a === b || ROLES.every((role) => a[role].every((v, i) => v === b[role][i]));
}

export { COLORS, DEFAULT_COLOR, defineColor, resolveColor, sameColors, isHex, rgb };
export type { Hex, Theme, ColorId, PaletteColor, ColorOptions, CustomColor, ColorValue };
