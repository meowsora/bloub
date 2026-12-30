import { DESIGN_RADIUS } from "../constants.js";
import { checkNumber } from "../validation.js";
import { parsePath, sampleCubics } from "./curves.js";
import { SAMPLE_DIRECTIONS, SAMPLE_ANGLES, radiusAt } from "./silhouette.js";

/** Target point count along the SVG path before measuring radii. */
const TARGET_SAMPLE_COUNT = 740;
/** Inset from the body edge used to fit the eyes, in reference radii. */
const EYE_CLEARANCE = 0.202;

/** Measure the outermost edge of a catalog contour along each shader direction. */
function measureRadii(path: string): number[] {
  const controls = parsePath(path);
  const segments = (controls.length - 1) / 3;
  const points = sampleCubics(controls, Math.ceil(TARGET_SAMPLE_COUNT / segments));

  return SAMPLE_DIRECTIONS.map((ray) => {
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
    return radius / DESIGN_RADIUS;
  });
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
