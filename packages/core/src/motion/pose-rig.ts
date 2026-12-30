import { TAU } from "../constants.js";
import type { Stance } from "../geometry/body.js";
import { blendEyes, blendGaze, createEye, createEyePair, patchEye } from "../geometry/face.js";
import type { HeadGaze, ResolvedEye, ResolvedFace } from "../geometry/face.js";
import { lerp, pulse } from "../math.js";
import { checkNumber } from "../validation.js";
import type { Look } from "./look.js";
import type { resolveMotionProfile } from "./motion-profile.js";

/** Fractions of a blink before its peak, held shut, and after the peak. */
const BLINK_CLOSE = 0.36;
const BLINK_HOLD = 0.09;
const BLINK_OPEN = 1 - BLINK_CLOSE;
/** Clip fractions at full takeover and the start of release. */
const TAKEOVER_PEAK = 0.23;
const TAKEOVER_RELEASE = 0.64;
/** Proportional changes at full eye lift, plus separation in body radii. */
const LIFT = { smileBend: 0.08, smileWidth: 0.06, round: 0.14, height: 0.22, gap: 0.035 };
/** Blink dimensions in body radii and fractions of resting width and tilt. */
const BLINK = { minWidth: 0.283, height: 0.092, widthScale: 0.98, tiltScale: 0.22 };
/** Fractions of a smiling eye's dimensions and curvature when closed. */
const SMILE_BLINK = { scale: 0.94, bend: 0.89 };
/** Closed lids in body radii with tilt in degrees. */
const DROWSY = createEye({ width: 0.417, height: 0.108, bend: -0.08, dy: 0.019 });
const WINK = createEyePair({ width: 0.404, height: 0.1, tilt: 8, bend: 0.071, dy: 0.044 });
const NARROW_WINK = createEyePair({ width: 0.29, height: 0.086, tilt: 5, bend: 0.012, dy: 0.052 });
/** Neutral stance in body radii, degrees and unitless weights. */
const NEUTRAL: Stance = { x: 0, y: 0, turn: 0, squash: 0, scale: 1, ground: 0 };
/** Fixed lid shapes in body radii for action peaks. */
const LIDS = {
  reach: createEye({ width: 0.405, height: 0.105, bend: -0.028, dy: 0.021 }),
  grin: createEye({ width: 0.411, height: 0.11, bend: 0.083, dy: 0.007 }),
  peek: createEye({ width: 0.336, height: 0.096, bend: -0.026, dy: 0.04 }),
};

/** Live facial geometry and movement before fitting to a silhouette. */
interface Pose extends ResolvedFace {
  readonly stance: Stance;
}

interface Appearance extends ResolvedFace {
  /** Action input from the live behavior before body fitting. */
  readonly stance?: Stance;
  /** Share of the voice signal coming from the real input, from 0 to 1. */
  readonly input?: number;
  /** Idle blink offset in seconds. */
  readonly idleOffset?: number;
  /** Test a scheduled blink onset in seconds relative to this sample. */
  readonly suppressBlink?: (onset: number) => boolean;
  /** Style reference before applying gaze, expression and action changes. */
  readonly restingFace: ResolvedFace;
  /** Normalized input/output intensity for listen and speak. */
  readonly level?: number | undefined;
  readonly look: Look;
}

interface ActionAppearance extends Appearance {
  readonly stance: Stance;
  /** Compute the foot only for actions that stay planted. */
  readonly footOffset: () => number;
  /** Horizontal sign selected once at the trigger. */
  readonly direction: -1 | 1;
}

type Movement = Partial<Omit<Stance, "ground">> & { ground?: number | (() => number) };

/** Position of an eye in screen order. */
type EyeIndex = 0 | 1;

/** Peak time and full length in seconds, within one cycle. */
interface BlinkTiming {
  readonly at: number;
  readonly duration: number;
}

type LidClosure = "blink" | "wink" | keyof typeof LIDS;

interface ClipTiming {
  /** Fraction of the clip, from 0 to 1. */
  progress: number;
  /** Loop period and time since entry in seconds. */
  duration: number;
  elapsed: number;
  /** Share of the underlying stance displaced at the peak. */
  takeover: number;
}

function createPoseRig(
  appearance: Appearance,
  profile: ReturnType<typeof resolveMotionProfile>,
  time: ClipTiming,
) {
  const { look } = appearance;
  const { expression, lid, gain } = profile;
  const { progress, duration, elapsed, takeover } = time;
  const bump = (start: number, peak: number, release: number, end: number) =>
    pulse(progress, start, peak, release, end);
  const wave = (phase = 0, cycles = 1) => (1 - Math.cos(TAU * (cycles * progress + phase))) / 2;

  const base = appearance.stance ?? NEUTRAL;
  const strength = appearance.stance ? bump(0, TAKEOVER_PEAK, TAKEOVER_RELEASE, 1) : 1;
  const displacement = takeover * strength;
  const keep = 1 - displacement;

  /** Numeric targets ease back to the loop. A foot offset locks the current contact point. */
  function move(
    { x = 0, y = 0, turn = 0, squash = 0, scale = 1, ground = base.ground }: Movement,
    groundWeight = appearance.stance ? takeover : 1,
  ) {
    const planted = typeof ground === "function";
    if (planted && progress === 0) {
      return;
    }
    const offset = planted ? ground() : base.y * keep;
    rig.stance = {
      x: x * gain + base.x * keep,
      y: y * gain + offset,
      turn: turn * gain + base.turn * keep,
      squash: squash * gain + base.squash * keep,
      scale: lerp(1, scale, gain) * lerp(base.scale, 1, displacement),
      ground: planted ? 1 : lerp(base.ground, ground, groundWeight * strength),
    };
  }

  /** Omitted angles keep their current direction. */
  function aim(target: Partial<HeadGaze>, weight = 1) {
    const { gaze } = rig;
    const { yaw = gaze.yaw, pitch = gaze.pitch, roll = gaze.roll } = target;
    rig.gaze = blendGaze(gaze, { yaw, pitch, roll }, weight);
  }

  /** Change both eyes, or only the one at the given index in screen order. */
  function changeEyes(
    change: (shape: ResolvedEye, index: EyeIndex) => ResolvedEye,
    only?: EyeIndex,
  ) {
    const [left, right] = rig.eyes;
    rig.eyes = [only === 1 ? left : change(left, 0), only === 0 ? right : change(right, 1)];
  }

  function liftEyes(amount: number, widen = 0) {
    changeEyes((shape) => {
      if (lid === "arc") {
        return {
          ...shape,
          bend: shape.bend * (1 + LIFT.smileBend * amount),
          width: shape.width * (1 + LIFT.smileWidth * amount),
        };
      }
      const round = lid === "round";
      return {
        ...shape,
        width: shape.width * (1 + (round ? LIFT.round : widen) * amount),
        height: shape.height * (1 + (round ? LIFT.round : LIFT.height) * amount),
      };
    });
    rig.gap += LIFT.gap * amount;
  }

  function closeEye(shape: ResolvedEye, index: EyeIndex, closure: LidClosure): ResolvedEye {
    if (closure === "wink") {
      if (lid === "open" || lid === "round") {
        return WINK[index];
      }
      const narrow = NARROW_WINK[index];
      return { ...narrow, dy: shape.dy + narrow.dy };
    }
    if (closure !== "blink") {
      return LIDS[closure];
    }
    if (profile.blink) {
      return patchEye(profile.blink(shape, index === 0 ? "left" : "right"));
    }
    if (lid === "arc") {
      return {
        ...shape,
        width: shape.width * SMILE_BLINK.scale,
        height: shape.height * SMILE_BLINK.scale,
        bend: shape.bend * SMILE_BLINK.bend,
      };
    }
    if (lid === "drooping") {
      return { ...DROWSY, dy: shape.dy + DROWSY.dy };
    }
    return createEye({
      width: Math.max(BLINK.minWidth, shape.width * BLINK.widthScale),
      height: BLINK.height,
      tilt: shape.tilt * BLINK.tiltScale,
      dy: shape.dy,
    });
  }

  function shut(
    amount: number,
    { eye, closure = "blink" }: { eye?: EyeIndex | undefined; closure?: LidClosure } = {},
  ) {
    if (amount > 0) {
      changeEyes((shape, index) => blendEyes(shape, closeEye(shape, index, closure), amount), eye);
    }
  }

  /** How far a scheduled blink has closed the lids at this time. */
  function blinkWeightFor({
    at,
    duration: length,
    period = duration,
  }: BlinkTiming & { period?: number }) {
    const clock = elapsed % period;
    const start = at - BLINK_CLOSE * length;
    // Skip a whole competing blink. A blink already in flight can finish opening.
    if (appearance.suppressBlink?.(start - clock)) {
      return 0;
    }
    return pulse(clock, start, at, at + BLINK_HOLD * length, at + BLINK_OPEN * length) * look.blink;
  }

  const rig = {
    gaze: appearance.gaze,
    eyes: appearance.eyes,
    gap: appearance.gap,
    stance: base,
    look,
    expression,
    level: appearance.level,
    input: appearance.input ?? 0,
    idleOffset: appearance.idleOffset ?? 0,
    gain,
    bump,
    wave,
    move,
    aim,
    changeEyes,
    liftEyes,
    shut,
    blinkWeightFor,
    /** Schedule a complete blink within the cycle. */
    blink({ at, duration: length }: BlinkTiming) {
      checkNumber(length, "blink duration", Number.MIN_VALUE, duration);
      checkNumber(at, "blink peak", length * BLINK_CLOSE, duration - length * BLINK_OPEN);
      shut(blinkWeightFor({ at, duration: length }));
    },
  };

  return rig;
}

type PoseRig = ReturnType<typeof createPoseRig>;

export { createPoseRig };
export type { ActionAppearance, Appearance, BlinkTiming, PoseRig, Pose };
