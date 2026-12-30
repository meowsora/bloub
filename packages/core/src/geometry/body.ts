import { VIEW_EXTENT } from "../constants.js";
import { clamp, radians } from "../math.js";
import type { FittedShape } from "./shape.js";
import { SAMPLE_DIRECTIONS } from "./silhouette.js";

/** Half-canvas in reference radii allowing for antialiasing and fur. */
const LIMIT = VIEW_EXTENT / 2 - 0.065;
/** Iterations to fit a stretched silhouette, only needed near the edge of the canvas. */
const FIT_STEPS = 10;

/** Body offsets in radii, clockwise turn in degrees and unitless deformation weights. */
interface Stance {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly squash: number;
  readonly scale: number;
  readonly ground: number;
}

/** Extra translation in reference radii and clockwise rotation in radians. */
interface Lean {
  readonly x: number;
  readonly y: number;
  readonly roll: number;
}

/** No pointer influence. */
const UPRIGHT: Lean = { x: 0, y: 0, roll: 0 };

/** Keep the foot fixed even when a different corner becomes the lowest point. */
function fitBody(shape: FittedShape, stance: Stance, lean: Lean = UPRIGHT) {
  const { radii, zoom, shiftY } = shape;
  const { turn, squash, scale, ground } = stance;
  // A loop and an action can each be valid but collapse the body when combined.
  if (squash <= -1 || scale <= 0 || !Object.values(stance).every(Number.isFinite)) {
    throw new RangeError("Expected a finite pose with positive body dimensions");
  }

  const x = stance.x + lean.x;
  const roll = radians(turn) + lean.roll;
  const cos = Math.cos(roll);
  const sin = Math.sin(roll);
  const offset = stance.y + shiftY + lean.y;

  function measureBounds(width: number, shrink = 1) {
    const scaleX = scale * zoom * shrink * width;
    const scaleY = (scale * zoom * shrink) / width;
    let left = 0;
    let right = 0;
    let low = 0;
    let high = 0;
    let foot = 0;
    for (let i = 0; i < radii.length; i++) {
      const ray = SAMPLE_DIRECTIONS[i]!;
      const dx = radii[i]! * ray.x * scaleX;
      const restY = radii[i]! * ray.y;
      const dy = restY * scaleY;
      const px = dx * cos - dy * sin;
      const py = dx * sin + dy * cos;
      left = Math.min(left, px);
      right = Math.max(right, px);
      low = Math.min(low, py);
      high = Math.max(high, py);
      foot = Math.max(foot, restY);
    }
    // Compare the rest foot, transformed outline and offsets in canvas coordinates.
    const drop = high - foot * zoom;
    return { left, right, low, high, drop, lift: offset - drop * ground, scaleX, scaleY };
  }

  // Preserve the intended placement when a lean and a squash would exhaust the same margin.
  function overflows({ left, right, low, high, lift }: ReturnType<typeof measureBounds>) {
    return squash < 0
      ? Math.max(high + lift, -low - lift) > LIMIT
      : Math.max(right + x, -left - x) > LIMIT;
  }

  let width = 1 + squash;
  let fit = measureBounds(width);
  if (squash !== 0 && overflows(fit)) {
    let excess = width;
    width = 1;
    for (let i = 0; i < FIT_STEPS; i++) {
      const mid = (width + excess) / 2;
      if (overflows(measureBounds(mid))) {
        excess = mid;
      } else {
        width = mid;
      }
    }
    fit = measureBounds(width);
  }
  // Translation alone cannot fit an oversized custom outline.
  const span = Math.max(fit.right - fit.left, fit.high - fit.low);
  if (span > 2 * LIMIT) {
    fit = measureBounds(width, (2 * LIMIT) / span);
  }

  const { scaleX, scaleY, drop } = fit;
  const y = clamp(fit.lift, -LIMIT - fit.low, LIMIT - fit.high);
  return {
    transform: { x: clamp(x, -LIMIT - fit.left, LIMIT - fit.right), y, scaleX, scaleY, roll },
    /** Height of the lowest point relative to the resting foot, before any lean. */
    footOffset: y - shiftY - lean.y + drop,
  };
}

export { fitBody };
export type { Lean, Stance };
