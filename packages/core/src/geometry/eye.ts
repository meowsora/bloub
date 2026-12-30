import { PATH_POINTS } from "../constants.js";
import { clamp } from "../math.js";
import { sampleCubics } from "./curves.js";
import type { ResolvedEye } from "./face.js";
import type { Point } from "./silhouette.js";

interface Outline extends Pick<ResolvedEye, "width" | "height" | "bend" | "oval"> {
  readonly points: readonly Point[];
}

/** Keep two local curves so asymmetric eyes can reuse both outlines. */
const OUTLINE_LIMIT = 2;
const outlineCache: Outline[] = [];
/** Minimum dimension difference, half-span and rise in body radii. */
const ROUND_EPSILON = 1e-5;
const MIN_SPAN = 1e-6;
const MIN_RISE = 1e-8;
/** Ellipse interpolation threshold and cap limits, unitless. */
const ELLIPSE_THRESHOLD = 0.999;
const MAX_RISE_RATIO = 0.91;
const CURVATURE_LIMIT = 2.15;

/** Samples per curve. Both outlines consist of eight cubic segments. */
const STEPS_PER_SEGMENT = PATH_POINTS / 8;
/** Bézier handle length for a 90° arc of a unit circle. */
const QUARTER = (4 / 3) * Math.tan(Math.PI / 8);
/** Bézier handle length for a 45° arc of a unit circle. */
const EIGHTH = (4 / 3) * Math.tan(Math.PI / 16);

function createEllipse(rx: number, ry: number): Point[] {
  function anchorAt(angle: number, handle: number) {
    return {
      x: rx * (Math.sin(angle) + handle * EIGHTH * Math.cos(angle)),
      y: ry * (-Math.cos(angle) + handle * EIGHTH * Math.sin(angle)),
    };
  }

  const controls = [anchorAt(0, 0)];
  for (let i = 0; i < 8; i++) {
    const start = (i * Math.PI) / 4;
    const end = start + Math.PI / 4;
    controls.push(anchorAt(start, 1), anchorAt(end, -1), anchorAt(end, 0));
  }
  return controls;
}

/** Trace the two offsets of a circular midline, with a round cap at each end. */
function createEyeCurve({ width, height, bend, oval }: ResolvedEye): Point[] {
  if (Math.abs(width - height) < ROUND_EPSILON || oval > ELLIPSE_THRESHOLD) {
    return createEllipse(width / 2, height / 2);
  }

  const vertical = height > width;
  const length = Math.max(width, height);
  const radius = Math.min(width, height) / 2;
  const half = Math.max(MIN_SPAN, (length / 2 - radius) * (1 - oval));
  const stretch = length / (2 * (half + radius));
  // Flatten the bend as the eye opens vertically, before its inner edge could cross itself.
  const limit = vertical
    ? 0
    : Math.min(half * MAX_RISE_RATIO, half ** 2 / (CURVATURE_LIMIT * radius));
  const rise = clamp(bend, -limit, limit);
  const angle = 2 * Math.atan(rise / half);
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const handle = (4 / 3) * Math.tan(angle / 4);
  const mid =
    Math.abs(rise) < MIN_RISE ? half / 3 : (handle * (half ** 2 + rise ** 2)) / (2 * rise);
  const outer = mid + handle * radius;
  const inner = mid - handle * radius;

  // End-cap coordinates along the tangent and outward normal.
  function capPointAt(tangent: number, normal: number) {
    return {
      x: half + tangent * cos + normal * sin,
      y: rise / 2 + tangent * sin - normal * cos,
    };
  }

  const cap = radius * QUARTER;
  const right = [
    { x: 0, y: -rise / 2 - radius },
    { x: outer, y: -rise / 2 - radius },
    capPointAt(-outer, radius),
    capPointAt(0, radius),
    capPointAt(cap, radius),
    capPointAt(radius, cap),
    capPointAt(radius, 0),
    capPointAt(radius, -cap),
    capPointAt(cap, -radius),
    capPointAt(0, -radius),
    capPointAt(-inner, -radius),
    { x: inner, y: -rise / 2 + radius },
    { x: 0, y: -rise / 2 + radius },
  ];
  const left = right
    .slice(0, -1)
    .reverse()
    .map(({ x, y }) => ({ x: -x, y }));
  return [...right, ...left].map(({ x, y }) =>
    vertical ? { x: -y, y: x * stretch } : { x: x * stretch, y },
  );
}

/** Optical sizing creates new objects. Only the four curve parameters affect the outline. */
function traceEye(eye: ResolvedEye): readonly Point[] {
  const { width, height, bend, oval } = eye;
  const cached = outlineCache.find(
    (entry) =>
      entry.width === width &&
      entry.height === height &&
      entry.bend === bend &&
      entry.oval === oval,
  );
  if (cached) {
    return cached.points;
  }

  const points = sampleCubics(createEyeCurve(eye), STEPS_PER_SEGMENT);
  outlineCache.unshift({ width, height, bend, oval, points });
  outlineCache.length = Math.min(outlineCache.length, OUTLINE_LIMIT);
  return points;
}

export { traceEye };
