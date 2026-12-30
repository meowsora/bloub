import type { Stance } from "../geometry/body.js";
import { blendEyes, checkGap, patchEye, patchGaze } from "../geometry/face.js";
import type { EyeShape, HeadGaze, ResolvedFace } from "../geometry/face.js";
import { checkNumber } from "../validation.js";
import { VOICE_RATE, createActionClip, createStateClip } from "./clip.js";
import type { ActionAppearance, Appearance, PoseRig } from "./pose-rig.js";
import { CLIP, resolveAction } from "./registry.js";
import type { ActionId, CustomAction, CustomState } from "./registry.js";

/** Default transition times in seconds. */
const DEFAULT_ENTER = 0.3;
const DEFAULT_HANDOFF = 0.2;

/** Eye index in screen order, or -1 for the pair. */
const EYE_INDEX = { left: 0, right: 1, both: -1 } as const;

type Side = keyof typeof EYE_INDEX;

interface MotionPose {
  /** Smoothed intensity from 0 to 1, absent when no input is connected. */
  readonly level: number | undefined;
  /** Live input weight from 0 to 1 while replacing the preview. */
  readonly input: number;
  readonly gaze: HeadGaze;
  readonly eyes: ResolvedFace["eyes"];
  gap: number;
  wave(phase?: number, cycles?: number): number;
  bump(start: number, peak: number, release: number, end: number): number;
  /** Merge offsets in radii, clockwise turn in degrees and unitless weights. */
  move(fields: Partial<Stance>): void;
  aim(target: Partial<HeadGaze>, weight?: number): void;
  eye(side: Side, patch: Partial<EyeShape>, weight?: number): void;
  close(side: Side, amount: number): void;
}

interface StatePose extends MotionPose {
  /** Peak time and full length in seconds, within this cycle. */
  blink(timing: { at: number; duration: number }): void;
}

interface ActionPose extends MotionPose {
  readonly direction: -1 | 1;
}

interface StateOptions {
  name?: string;
  /** Loop duration, entry blend and poster time in seconds. */
  duration: number;
  enter?: number;
  posterAt?: number;
  follow?: boolean;
  allowActions?: boolean;
  /** Respond to live audio. The rate is in inverse seconds. An accent lets speech timing trigger it. */
  voice?: { rate?: number; accent?: ActionId };
  /** Compute the loop pose from progress and p. Blending can sample the same progress more than once. */
  pose(progress: number, p: StatePose): void;
}

interface ActionOptions {
  name?: string;
  /** Reference duration and interruption blend in seconds. */
  duration: number;
  handoff?: number;
  /** Fraction of the underlying body movement displaced at the peak. */
  takeover?: number;
  direction?: "same" | "opposite";
  /** Fraction of the action to protect from automatic blinks, plus a tail in seconds. */
  protectBlink?: { until: number; tail?: number };
  adapt?: boolean;
  /** Apply the action to p. The same progress may be sampled with different underlying poses. */
  pose(progress: number, p: ActionPose): void;
}

function checkWeight(value: number) {
  return checkNumber(value, "weight", 0, 1);
}

/** Adapt an authored callback to a clip. The declared pose type hides the other kind's extras. */
function wrapPose(
  duration: number,
  handler: (progress: number, tools: StatePose & ActionPose) => void,
) {
  checkNumber(duration, "duration", Number.MIN_VALUE);

  function pose(
    progress: number,
    rig: PoseRig,
    { direction = 1 }: Appearance & Partial<Pick<ActionAppearance, "direction">>,
  ) {
    let movement: Partial<Stance> | undefined;
    handler(progress, {
      level: rig.level,
      input: rig.input,
      wave: rig.wave,
      bump: rig.bump,
      blink: rig.scheduleBlink,
      direction,
      get gaze() {
        return rig.gaze;
      },
      get eyes() {
        return rig.eyes;
      },
      get gap() {
        return rig.gap;
      },
      set gap(value) {
        rig.gap = checkGap(value);
      },
      move(fields) {
        checkNumber(fields.ground ?? 0, "ground", 0, 1);
        movement = { ...movement, ...fields };
      },
      aim(target, amount = 1) {
        const { yaw, pitch, roll } = patchGaze(rig.gaze, target);
        rig.aim(yaw, pitch, checkWeight(amount), roll);
      },
      eye(side, patch, amount = 1) {
        const which = EYE_INDEX[side];
        const t = checkWeight(amount);
        rig.changeEyes((e, i) =>
          which === -1 || which === i ? blendEyes(e, patchEye(e, patch), t) : e,
        );
      },
      close(side, amount) {
        rig.shut(checkWeight(amount), EYE_INDEX[side]);
      },
    });
    if (movement) {
      // An explicit ground target is independent of body takeover.
      rig.move(movement, 1);
    }
  }

  return { id: "custom", duration, pose };
}

function defineState({
  name = "custom",
  duration,
  pose,
  enter = DEFAULT_ENTER,
  posterAt = 0,
  follow,
  allowActions,
  voice: { rate = VOICE_RATE, accent } = {},
}: StateOptions): CustomState {
  if (!(posterAt >= 0 && posterAt < duration)) {
    throw new RangeError("posterAt must be inside the loop");
  }
  const clip = createStateClip({
    ...wrapPose(duration, pose),
    transition: checkNumber(enter, "enter", 0),
    poster: posterAt / duration,
    follow,
    allowActions,
    voice: {
      rate: checkNumber(rate, "voice rate", Number.MIN_VALUE),
      accent: accent && resolveAction(accent),
    },
  });
  return { kind: "state", name, [CLIP]: clip };
}

function defineAction({
  name = "custom",
  duration,
  pose,
  handoff = DEFAULT_HANDOFF,
  takeover = 0,
  direction = "same",
  adapt = false,
  protectBlink,
}: ActionOptions): CustomAction {
  if (protectBlink) {
    checkNumber(protectBlink.until, "until", 0, 1);
    checkNumber(protectBlink.tail ?? 0, "tail", 0);
  }
  const clip = createActionClip({
    ...wrapPose(duration, pose),
    transition: checkNumber(handoff, "handoff", 0),
    direction,
    adapt,
    takeover: checkNumber(takeover, "takeover", 0, 1),
    protectBlink,
  });
  return { kind: "action", name, [CLIP]: clip };
}

export { defineState, defineAction };
export type { ActionOptions, StateOptions, ActionPose, StatePose, MotionPose };
