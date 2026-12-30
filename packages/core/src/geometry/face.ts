import { MAX_EYE_GAP } from "../constants.js";
import { ease, lerp, sizeWeight } from "../math.js";

/** Half-strength size in projected CSS pixels and dimensionless slope for small-eye compensation. */
const EYE_MID_SIZE = 80;
const EYE_SLOPE = 2.2;
/** Range of stroke thicknesses in reference radii over which widening fades out. */
const THIN_STROKE = 0.185;
const FULL_STROKE = 0.4;
/** Maximum fractional enlargement of the full outline and extra stroke weight for thin eyes. */
const EYE_GAIN = 0.24;
const STROKE_GAIN = 0.24;
/** Horizontal lid span in body radii where all extra weight goes into thickness. */
const MAX_LID_SPAN = 0.5;
/** Width minus thickness (radii) above which the lid has room for full curvature. */
const ARC_SPAN = 0.25;
/** Minimum absolute rise in radii for full arc correction. */
const ARC_RISE = 0.04;
/** Fraction of the extra weight removed to keep curved lids inside the flower at 16 px. */
const ARC_RELIEF = 0.38;
/** Fraction of the mean added eye width reserved for spacing. */
const GAP_GAIN = 0.6;

/** Dimensions are in body radii before bending and projection. */
interface EyeShape {
  readonly width: number;
  readonly height: number;
  /** Clockwise rotation in degrees. */
  readonly tilt: number;
  readonly open: number;
  /** Rise of the midline. Positive values arch upward. */
  readonly bend?: number;
  readonly dy?: number;
  /** From capsule (0) to ellipse (1). */
  readonly oval?: number;
}

interface HeadGaze {
  /** Horizontal turn, positive to the right. */
  readonly yaw: number;
  /** Vertical turn, positive upward. */
  readonly pitch: number;
  /** Clockwise rotation in degrees. */
  readonly roll: number;
}

interface Face {
  readonly gaze: HeadGaze;
  /** Horizontal eye spacing in body radii before projection. */
  readonly gap: number;
  readonly eyes: readonly [EyeShape, EyeShape];
}

/** Defaults are filled at the input boundary, before any pose or projection. */
type ResolvedEye = Required<EyeShape>;

interface ResolvedFace extends Face {
  readonly eyes: readonly [ResolvedEye, ResolvedEye];
}

function eye(width: number, height: number, tilt = 0, bend = 0, dy = 0, oval = 0): ResolvedEye {
  return { width, height, tilt, bend, dy, oval, open: 1 };
}

function eyePair(
  width: number,
  height: number,
  tilt = 0,
  bend = 0,
  dy = 0,
  oval = 0,
): ResolvedFace["eyes"] {
  return [eye(width, height, tilt, bend, dy, oval), eye(width, height, -tilt, bend, dy, oval)];
}

function createFace(
  [yaw, pitch, roll]: readonly [number, number, number],
  gap: number,
  eyes: ResolvedFace["eyes"],
): ResolvedFace {
  return { gaze: { yaw, pitch, roll }, gap, eyes };
}

function blendEyes(from: ResolvedEye, to: ResolvedEye, t: number): ResolvedEye {
  return {
    width: lerp(from.width, to.width, t),
    height: lerp(from.height, to.height, t),
    tilt: lerp(from.tilt, to.tilt, t),
    open: lerp(from.open, to.open, t),
    bend: lerp(from.bend, to.bend, t),
    oval: lerp(from.oval, to.oval, t),
    dy: lerp(from.dy, to.dy, t),
  };
}

function blendGaze(from: HeadGaze, to: HeadGaze, t: number): HeadGaze {
  return {
    yaw: lerp(from.yaw, to.yaw, t),
    pitch: lerp(from.pitch, to.pitch, t),
    roll: lerp(from.roll, to.roll, t),
  };
}

function blendFaces(from: ResolvedFace, to: ResolvedFace, t: number): ResolvedFace {
  return {
    gaze: blendGaze(from.gaze, to.gaze, t),
    gap: lerp(from.gap, to.gap, t),
    eyes: [blendEyes(from.eyes[0], to.eyes[0], t), blendEyes(from.eyes[1], to.eyes[1], t)],
  };
}

/** Enlarge the full eye and favor thickness over span on wide lids. */
function opticalFace(base: ResolvedFace, size: number): ResolvedFace {
  const weight = sizeWeight(size, EYE_MID_SIZE, EYE_SLOPE);
  const gain = weight * EYE_GAIN;

  function adjust(shape: ResolvedEye): ResolvedEye {
    const { width, height, bend } = shape;
    const stroke = Math.min(width, height);
    const extra = stroke * weight * STROKE_GAIN * (1 - ease(stroke, THIN_STROKE, FULL_STROKE));
    // The distance between the round caps measures how much horizontal room a lid already uses.
    const across = 1 - ease(width - height, 0, MAX_LID_SPAN);
    const scaleX = 1 + gain * across;
    const widened = width * scaleX + extra * across;
    // Keep the centerline rise/chord ratio as caps grow. Fade in only on horizontal arcs.
    const arc = ease(width - height, 0, ARC_SPAN) * ease(Math.abs(bend), 0, ARC_RISE);
    const thickened = height * (1 + gain) + extra * (1 - ARC_RELIEF * arc);
    const chord = Math.max(0, width - height);
    const span = lerp(widened, thickened + chord, arc);
    return {
      ...shape,
      width: span,
      height: thickened,
      bend: bend * lerp(scaleX, 1, arc),
    };
  }

  const left = adjust(base.eyes[0]);
  const right = adjust(base.eyes[1]);
  const added = left.width + right.width - base.eyes[0].width - base.eyes[1].width;
  return {
    gaze: base.gaze,
    eyes: [left, right],
    gap: Math.min(MAX_EYE_GAP, base.gap + (GAP_GAIN * added) / 2),
  };
}

export { eye, eyePair, createFace, blendEyes, blendGaze, blendFaces, opticalFace };
export type { EyeShape, HeadGaze, Face, ResolvedFace, ResolvedEye };
