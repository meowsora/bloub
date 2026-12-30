import { RADIAL_SAMPLES, TAU } from "../../constants.js";
import type { Transform } from "../../frame.js";
import { SAMPLE_DIRECTIONS } from "../../geometry/silhouette.js";
import { wrap } from "../../math.js";

/** Radians between consecutive outline samples. */
const STEP = TAU / RADIAL_SAMPLES;
/** Half-width of each circular smoothing pass, in angular samples. */
const SPAN = 10;
/** Number of radii in one sliding window. */
const WINDOW = 2 * SPAN + 1;
/** Concave curvature at half occlusion, in inverse reference radii. */
const HALF_OCCLUSION_CURVATURE = 4;

function at(profile: ArrayLike<number>, i: number) {
  return profile[wrap(i, RADIAL_SAMPLES)]!;
}

/** A periodic sliding window keeps animated profiles linear in the sample count. */
function smooth(input: ArrayLike<number>, output: Float64Array) {
  let sum = 0;
  for (let i = -SPAN; i <= SPAN; i++) {
    sum += at(input, i);
  }
  for (let i = 0; i < RADIAL_SAMPLES; i++) {
    output[i] = sum / WINDOW;
    sum += at(input, i + SPAN + 1) - at(input, i - SPAN);
  }
}

/** Keep the exact silhouette for coverage. Differentiate only the soft surface beneath it. */
function packProfile(radii: readonly number[], surface: Float64Array, samples: Float32Array) {
  for (let i = 0; i < RADIAL_SAMPLES; i++) {
    const r = surface[i]!;
    const left = at(surface, i - 1);
    const right = at(surface, i + 1);
    const slope = (right - left) / (2 * STEP);
    const second = (right + left - 2 * r) / (STEP * STEP);
    // Signed curvature of a polar curve, positive here only on inward bends.
    const speed2 = r * r + slope * slope;
    const hollow = Math.max(0, r * second - speed2 - slope * slope);
    const occlusion =
      hollow && hollow / (hollow + HALF_OCCLUSION_CURVATURE * speed2 * Math.sqrt(speed2));
    samples.set([radii[i]!, slope, r, occlusion], 4 * i);
  }
}

/** The input radii are immutable. A new pose can rotate the same profile without uploading it. */
function createSurfaceProfile(gl: WebGL2RenderingContext) {
  const samples = new Float32Array(RADIAL_SAMPLES * 4);
  const surface = new Float64Array(RADIAL_SAMPLES);
  const scratch = new Float64Array(RADIAL_SAMPLES);
  let previous: readonly number[] | undefined;

  return function upload(radii: readonly number[], transform: Transform) {
    if (previous !== radii) {
      // Three box filters approximate a Gaussian without a wide convolution per sample.
      smooth(radii, surface);
      smooth(surface, scratch);
      smooth(scratch, surface);
      packProfile(radii, surface, samples);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RADIAL_SAMPLES, 1, gl.RGBA, gl.FLOAT, samples);
      previous = radii;
    }
    const dx = Math.sin(transform.roll) * transform.scaleX;
    const dy = Math.cos(transform.roll) * transform.scaleY;
    return Math.max(...SAMPLE_DIRECTIONS.map(({ x, y }, i) => radii[i]! * (x * dx + y * dy)));
  };
}

export { createSurfaceProfile };
