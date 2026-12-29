import { isHex, rgb } from "../catalog/colors.js";
import type { Hex } from "../catalog/colors.js";
import { DESIGN_RADIUS, MAX_PATH_POINTS } from "../constants.js";
import type { Rgb } from "../drawing.js";
import { sampleCubics } from "../geometry/curves.js";
import { parsePath } from "../geometry/path.js";
import type { Point } from "../geometry/silhouette.js";
import { checkFields, checkNumber } from "../validation.js";

/** Maximum number of parsed strings retained by a material renderer. */
const CACHE_SIZE = 32;
/** Target subdivisions per cubic, reduced for paths with many curves. */
const CURVE_STEPS = 12;
/** Minimum subdivisions per cubic before rejecting an over-budget contour. */
const MIN_CURVE_STEPS = 3;
/** Valid style fields for one path draw. */
const STYLE_FIELDS = ["fill", "stroke", "strokeWidth", "x", "y", "scaleX", "scaleY", "clip"];

type Ink = Rgb | Hex;
type PathData = string | readonly (readonly [x: number, y: number])[];

type PathStyle = {
  /** Translation in design units, applied after scaling. */
  readonly x?: number;
  readonly y?: number;
  /** Signed scale around the body origin. Stroke width stays constant. */
  readonly scaleX?: number;
  readonly scaleY?: number;
  /** Restrict this draw to the current body silhouette. */
  readonly clip?: "body";
} & (
  | { readonly fill: Ink; readonly stroke?: never; readonly strokeWidth?: never }
  | { readonly fill?: Ink; readonly stroke: Ink; readonly strokeWidth?: number }
);

interface Contour {
  readonly points: readonly Point[];
  readonly closed: boolean;
}

function color(value: Ink): Rgb {
  if (isHex(value)) {
    return rgb(value);
  }
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    ![...value].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
  ) {
    throw new TypeError("Expected an RGB triple or a six-digit hex color");
  }
  return value;
}

/** Reserve one point per line and keep the final endpoint even on open strokes. */
function flatten(source: string): Contour {
  const { controls, closed, curves } = parsePath(source);
  const segments = (controls.length - 1) / 3;
  const lines = segments - curves;
  const available = MAX_PATH_POINTS - 1 - lines;
  if (segments < 1 || available < curves * MIN_CURVE_STEPS) {
    throw new RangeError(`Expected a drawable path within ${MAX_PATH_POINTS} points`);
  }
  const steps = curves ? Math.min(CURVE_STEPS, Math.floor(available / curves)) : 1;
  const points = sampleCubics(controls, steps, 1);
  points.push(controls.at(-1)!);
  return { points, closed };
}

/** Keep static paths hot without retaining every frame of an animated path. */
function createPathReader() {
  const cache = new Map<string, Contour>();

  function read(data: PathData): Contour {
    if (typeof data === "string") {
      const cached = cache.get(data);
      if (cached) {
        return cached;
      }
      const contour = flatten(data);
      if (cache.size === CACHE_SIZE) {
        cache.delete(cache.keys().next().value!);
      }
      cache.set(data, contour);
      return contour;
    }
    if (!Array.isArray(data) || data.length < 2 || data.length > MAX_PATH_POINTS) {
      throw new RangeError(`Expected 2 to ${MAX_PATH_POINTS} path points`);
    }
    const points: Point[] = [];
    for (const pair of data) {
      if (!Array.isArray(pair) || pair.length !== 2) {
        throw new TypeError("Expected an [x, y] pair");
      }
      points.push({ x: checkNumber(pair[0], "path x"), y: checkNumber(pair[1], "path y") });
    }
    return { points, closed: false };
  }

  return (data: PathData, style: PathStyle) => {
    checkFields(style, STYLE_FIELDS, "path style");
    const { fill, stroke, strokeWidth = 1, x = 0, y = 0, scaleX = 1, scaleY = 1, clip } = style;
    if (fill === undefined && stroke === undefined) {
      throw new TypeError("Expected a path fill or stroke");
    }
    if (clip !== undefined && clip !== "body") {
      throw new TypeError("Expected a body clip");
    }
    if (style.strokeWidth !== undefined && stroke === undefined) {
      throw new TypeError("strokeWidth requires a stroke");
    }
    checkNumber(strokeWidth, "strokeWidth", Number.MIN_VALUE);
    checkNumber(x, "x");
    checkNumber(y, "y");
    checkNumber(scaleX, "scaleX");
    checkNumber(scaleY, "scaleY");
    const { points, closed } = read(data);
    if (fill !== undefined && points.length < 3) {
      throw new RangeError("A fill needs at least three points");
    }
    return {
      points,
      local: {
        x: x / DESIGN_RADIUS,
        y: y / DESIGN_RADIUS,
        scaleX: scaleX / DESIGN_RADIUS,
        scaleY: scaleY / DESIGN_RADIUS,
      },
      closed,
      fill: fill === undefined ? undefined : color(fill),
      stroke: stroke === undefined ? undefined : color(stroke),
      halfWidth: strokeWidth / (2 * DESIGN_RADIUS),
      clipped: clip === "body",
    };
  };
}

export { createPathReader };
export type { PathData, PathStyle };
