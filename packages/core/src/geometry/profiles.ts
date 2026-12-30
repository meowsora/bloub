import { DESIGN_RADIUS } from "../constants.js";
import { clamp } from "../math.js";
import { sampleCubics } from "./curves.js";
import { pathControls, roundSample } from "./path.js";
import { SAMPLE_ANGLES, radiusAt } from "./silhouette.js";
import type { Point } from "./silhouette.js";

/** Target point count along the SVG path before measuring radii. */
const TARGET_SAMPLE_COUNT = 740;
/** Minimum samples per cubic curve. */
const MIN_STEPS_PER_SEGMENT = 10;

/** Inset from the body edge used to fit the eyes, in design units. */
const EYE_CLEARANCE = 20.2;
/** Eye inset in reference radii for custom shapes. */
const NORMALIZED_CLEARANCE = roundSample(EYE_CLEARANCE / DESIGN_RADIUS);

/** Nearest position on a ray where an eye would touch this outline point. */
function eyeLimit(along: number, across: number, clearance: number): number {
  if (along <= 0 || Math.abs(across) >= clearance) {
    return Infinity;
  }
  return along - Math.sqrt(clearance ** 2 - across ** 2);
}

type ViewBox = readonly [minX: number, minY: number, width: number, height: number];

/** Apply the same uniform scale to anchors and handles before sampling and eye fitting. */
function fitViewBox(controls: Point[], viewBox: ViewBox) {
  if (!Array.isArray(viewBox) || viewBox.length !== 4) {
    throw new TypeError("Expected viewBox [minX, minY, width, height]");
  }
  const [minX, minY, width, height] = viewBox;
  if (![minX, minY, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError("Expected a finite viewBox with positive width and height");
  }
  const scale = (2 * DESIGN_RADIUS) / Math.max(width, height);
  return controls.map(({ x, y }) => ({
    x: (x - minX - width / 2) * scale,
    y: (y - minY - height / 2) * scale,
  }));
}

/** Count crossings of the positive X axis to reject outlines that miss the origin. */
function surroundsCenter(points: readonly Point[]) {
  let inside = false;
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const cross = a.x * b.y - a.y * b.x;
    if (cross === 0 && a.x * b.x + a.y * b.y <= 0) {
      return false;
    }
    if (a.y > 0 !== b.y > 0 && cross / (b.y - a.y) > 0) {
      inside = !inside;
    }
  }
  return inside;
}

/** Measure the outermost edge and the innermost eye limit along each shader direction. */
function pathProfile(path: string, unitCircle: boolean, viewBox?: ViewBox) {
  const source = pathControls(path);
  const controls = viewBox === undefined ? source : fitViewBox(source, viewBox);
  const segments = (controls.length - 1) / 3;
  if (segments === 0) {
    throw new RangeError("Expected a nonempty shape contour");
  }
  const steps = Math.max(MIN_STEPS_PER_SEGMENT, Math.ceil(TARGET_SAMPLE_COUNT / segments));
  const points = sampleCubics(controls, steps);
  if (!surroundsCenter(points)) {
    throw new RangeError("Shape path must surround the center. Check the path or viewBox");
  }
  const radii: number[] = [];
  const safeRadii: number[] = [];

  for (const angle of SAMPLE_ANGLES) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let radius = 0;
    let safe = Infinity;

    for (let i = 0; i < points.length; i++) {
      const { x, y } = points[i]!;
      const next = points[(i + 1) % points.length]!;
      const along = x * dx + y * dy;
      const across = x * dy - y * dx;
      const nextAcross = next.x * dy - next.y * dx;
      if (across * nextAcross <= 0 && across !== nextAcross) {
        const t = across / (across - nextAcross);
        radius = Math.max(radius, along + t * ((next.x - x) * dx + (next.y - y) * dy));
      }
      safe = Math.min(safe, eyeLimit(along, across, EYE_CLEARANCE));
    }

    // The reference circle has an exact unit radius. Its eye limits still follow the path.
    radii.push(unitCircle ? 1 : roundSample(radius / DESIGN_RADIUS));
    // Thin contours can leave no room for eyes. Sparse samples may miss the clearance band.
    safeRadii.push(roundSample(clamp(safe, 0, radius) / DESIGN_RADIUS));
  }

  return { radii, safeRadii };
}

/** Keep fitting buffers independent of the caller, even for a complete sample grid. */
function resample(radii: readonly number[]): readonly number[] {
  return radii.length === SAMPLE_ANGLES.length
    ? [...radii]
    : SAMPLE_ANGLES.map((angle) => radiusAt(radii, angle));
}

/** Custom outlines and optional clearance samples use reference radii. */
function radialProfile(radii: readonly number[], clearance?: readonly number[]) {
  const samples = resample(radii);
  if (!samples.some((radius) => radius > 0)) {
    throw new RangeError("Shape must have a positive radius after resampling");
  }
  if (clearance !== undefined) {
    return { radii: samples, safeRadii: resample(clearance) };
  }

  const points = samples.map((r, i) => ({
    x: r * Math.cos(SAMPLE_ANGLES[i]!),
    y: r * Math.sin(SAMPLE_ANGLES[i]!),
  }));

  const safeRadii = SAMPLE_ANGLES.map((angle, i) => {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let safe = samples[i]!;

    for (const point of points) {
      const along = point.x * dx + point.y * dy;
      const across = point.x * dy - point.y * dx;
      safe = Math.min(safe, eyeLimit(along, across, NORMALIZED_CLEARANCE));
    }
    return Math.max(0, safe);
  });

  return { radii: samples, safeRadii };
}

export { pathProfile, radialProfile };
export type { ViewBox };
