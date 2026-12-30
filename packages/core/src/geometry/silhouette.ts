import { RADIAL_SAMPLES, TAU } from "../constants.js";
import { lerp, wrap } from "../math.js";

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Body outline in units of the reference circle's radius. */
interface Silhouette {
  /** Equal angular intervals clockwise from the positive x-axis. */
  readonly radii: readonly number[];
}

/** Body sample angles in radians, clockwise from the positive x-axis. */
const SAMPLE_ANGLES = Array.from({ length: RADIAL_SAMPLES }, (_, i) => (i / RADIAL_SAMPLES) * TAU);
/** Unit vector for each sample angle. */
const SAMPLE_DIRECTIONS: readonly Point[] = SAMPLE_ANGLES.map((angle) => ({
  x: Math.cos(angle),
  y: Math.sin(angle),
}));

/** Interpolate the radius between the two nearest samples. */
function radiusAt(radii: readonly number[], angle: number): number {
  const position = wrap(angle / TAU) * radii.length;
  const index = Math.floor(position);
  const from = radii[index % radii.length]!;
  const to = radii[(index + 1) % radii.length]!;

  return lerp(from, to, position - index);
}

function blendRadii(from: readonly number[], to: readonly number[], t: number): readonly number[] {
  return to.map((radius, i) => lerp(from[i]!, radius, t));
}

export { SAMPLE_ANGLES, SAMPLE_DIRECTIONS, radiusAt, blendRadii };
export type { Point, Silhouette };
