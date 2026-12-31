import { DESIGN_RADIUS } from "../constants.js";
import { checkNumber } from "../validation.js";
import { sampleCubics } from "./curves.js";
import { parsePath } from "./path.js";
import { SAMPLE_DIRECTIONS, SAMPLE_ANGLES, radiusAt } from "./silhouette.js";
import type { Point } from "./silhouette.js";

/** Source box as minimum x, minimum y, width and height in path units. */
type ViewBox = readonly [minX: number, minY: number, width: number, height: number];

/** Design coordinates, centered at (0, 0) around the reference circle. */
const DESIGN_VIEW_BOX: ViewBox = [
  -DESIGN_RADIUS,
  -DESIGN_RADIUS,
  2 * DESIGN_RADIUS,
  2 * DESIGN_RADIUS,
];
/** Points per path segment before measuring radii. */
const STEPS_PER_SEGMENT = 64;
/** Smallest path radius in reference radii. Rounding can nudge an edge off the center. */
const MIN_PATH_RADIUS = 1e-6;
/** Inset from the body edge used to fit the eyes, in reference radii. */
const EYE_CLEARANCE = 0.202;

/** Center the box and scale its longer side to the diameter of the reference circle. */
function fitViewBox(controls: readonly Point[], [minX, minY, width, height]: ViewBox): Point[] {
  checkNumber(width, "viewBox width", Number.MIN_VALUE);
  checkNumber(height, "viewBox height", Number.MIN_VALUE);
  const centerX = checkNumber(minX, "viewBox minX") + width / 2;
  const centerY = checkNumber(minY, "viewBox minY") + height / 2;
  const scale = 2 / Math.max(width, height);
  return controls.map(({ x, y }) => ({ x: (x - centerX) * scale, y: (y - centerY) * scale }));
}

/** Measure the outermost edge of a closed path along each shader direction. */
function measureRadii(path: string, viewBox = DESIGN_VIEW_BOX): number[] {
  const points = sampleCubics(fitViewBox(parsePath(path), viewBox), STEPS_PER_SEGMENT);

  const radii = SAMPLE_DIRECTIONS.map((ray) => {
    let radius = 0;
    let from = points.at(-1)!;
    for (const to of points) {
      const start = from.x * ray.y - from.y * ray.x;
      const end = to.x * ray.y - to.y * ray.x;
      if (start * end <= 0 && start !== end) {
        const t = start / (start - end);
        const x = from.x + t * (to.x - from.x);
        const y = from.y + t * (to.y - from.y);
        radius = Math.max(radius, x * ray.x + y * ray.y);
      }
      from = to;
    }
    return radius;
  });
  if (!radii.every((radius) => radius > MIN_PATH_RADIUS)) {
    throw new RangeError("Path must surround the center of its viewBox");
  }
  return radii;
}

/** Copy a profile onto the shader grid, independent of the caller's array. */
function resample(radii: readonly number[]): readonly number[] {
  checkNumber(radii.length, "radius count", 1);
  // Resampling could blend an invalid radius into its neighbors or skip it.
  for (const radius of radii) {
    checkNumber(radius, "radius", 0);
  }
  return SAMPLE_ANGLES.map((angle) => radiusAt(radii, angle));
}

/** Farthest position on each ray where an eye still clears every point of the outline. */
function measureClearance(radii: readonly number[]): readonly number[] {
  const points = SAMPLE_DIRECTIONS.map(({ x, y }, i) => ({ x: x * radii[i]!, y: y * radii[i]! }));

  return SAMPLE_DIRECTIONS.map((ray, i) => {
    let safe = radii[i]!;
    for (const { x, y } of points) {
      const along = x * ray.x + y * ray.y;
      const across = x * ray.y - y * ray.x;
      if (along > 0 && Math.abs(across) < EYE_CLEARANCE) {
        safe = Math.min(safe, along - Math.sqrt(EYE_CLEARANCE ** 2 - across ** 2));
      }
    }
    return Math.max(0, safe);
  });
}

/** Sample an outline and its eye clearance, deriving the clearance when it is absent. */
function sampleProfile(source: readonly number[], clearance?: readonly number[]) {
  const radii = resample(source);
  if (!radii.some((radius) => radius > 0)) {
    throw new RangeError("Shape must have a positive radius");
  }
  return { radii, safeRadii: clearance ? resample(clearance) : measureClearance(radii) };
}

export { measureRadii, sampleProfile };
export type { ViewBox };
