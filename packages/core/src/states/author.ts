import { patchEye, patchGaze, validEye, validGaze } from "../catalog/expressions.js";
import { MAX_EYE_GAP } from "../constants.js";
import type { Stance } from "../geometry/body.js";
import { blendEyes } from "../geometry/face.js";
import type { EyeShape, Face, HeadGaze } from "../geometry/face.js";
import { checkDefinition, checkFields, checkNumber } from "../validation.js";
import { createClip } from "./define.js";
import type { Clip } from "./define.js";
import type { BumpTiming, Performance, WaveTiming } from "./poses.js";

/** Opaque clip identity, independent of labels or preset names. */
const CLIP = Symbol("clip");
/** Default transition times in seconds. */
const ENTER = 0.3;
const HANDOFF = 0.2;

type Side = "left" | "right" | "both";

interface MotionPose {
  /** Smoothed intensity from 0 to 1, absent when no input is connected. */
  readonly level: number | undefined;
  /** Live input weight from 0 to 1 while replacing the preview. */
  readonly input: number;
  readonly gaze: HeadGaze;
  readonly eyes: Face["eyes"];
  gap: number;
  /** Smooth oscillation with phase in turns and one cycle by default. */
  wave(options: WaveTiming): number;
  wave(phase?: number, cycles?: number): number;
  /** Rise, hold and fall over normalized progress. The outer bounds default to 0 and 1. */
  bump(options: BumpTiming): number;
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
  /** Apply the gesture to p. The same progress may be sampled with different underlying poses. */
  pose(progress: number, p: ActionPose): void;
}

interface CustomState {
  readonly kind: "state";
  readonly name: string;
  readonly [CLIP]: Clip;
}

interface CustomAction {
  readonly kind: "action";
  readonly name: string;
  readonly [CLIP]: Clip;
}

function clipOf(value: CustomState | CustomAction, kind: "state" | "action"): Clip | undefined {
  return value?.kind === kind ? value[CLIP] : undefined;
}

function eyeIndex(side: Side) {
  if (side === "both") {
    return -1;
  }
  if (side === "left") {
    return 0;
  }
  if (side === "right") {
    return 1;
  }
  throw new TypeError("Invalid eye side");
}

function weight(n: number) {
  return checkNumber(n, "weight", 0, 1);
}

function checkMovement(fields: Partial<Stance>) {
  checkFields(fields, ["x", "y", "turn", "squash", "scale", "ground"], "movement");
  const { squash = 0, scale = 1, ground = 0 } = fields;
  if (
    !Object.values(fields).every(Number.isFinite) ||
    squash <= -1 ||
    scale <= 0 ||
    ground < 0 ||
    ground > 1
  ) {
    throw new RangeError("Invalid body movement in pose()");
  }
}

function source<T extends object>(
  duration: number,
  handler: (progress: number, tools: MotionPose & T) => void,
  extras: (frame: Performance) => T,
) {
  checkNumber(duration, "duration", Number.MIN_VALUE);
  if (typeof handler !== "function") {
    throw new TypeError("Expected pose(progress, p)");
  }

  function pose(progress: number, frame: Performance) {
    let movement: Partial<Stance> | undefined;
    const tools: MotionPose & T = {
      ...extras(frame),
      level: frame.level,
      input: frame.input,
      wave(value: number | WaveTiming = 0, frequency: number = 1) {
        if (typeof value === "number") {
          return frame.wave({ phase: value, cycles: frequency });
        }
        checkFields(value, ["phase", "cycles"], "wave");
        const { phase = 0, cycles = 1 } = value;
        return frame.wave({
          phase: checkNumber(phase, "phase"),
          cycles: checkNumber(cycles, "cycles"),
        });
      },
      bump(...args: [BumpTiming] | [number, number, number, number]) {
        if (args.length === 4) {
          const [start, peak, release, end] = args;
          return frame.bump({ start, peak, release, end });
        }
        const [timing] = args;
        checkFields(timing, ["start", "peak", "release", "end"], "bump");
        const { start = 0, peak, release, end = 1 } = timing;
        checkNumber(start, "start", 0, 1);
        checkNumber(peak, "peak", 0, 1);
        checkNumber(release, "release", 0, 1);
        checkNumber(end, "end", 0, 1);
        if (start >= peak || peak > release || release >= end) {
          throw new RangeError("Expected start < peak <= release < end");
        }
        return frame.bump({ start, peak, release, end });
      },
      get gaze() {
        return frame.gaze;
      },
      get eyes() {
        return frame.eyes;
      },
      get gap() {
        return frame.gap;
      },
      set gap(value) {
        frame.gap = checkNumber(value, "gap", Number.MIN_VALUE, MAX_EYE_GAP);
      },
      move(fields) {
        checkMovement(fields);
        movement = { ...movement, ...fields };
      },
      aim(target, amount = 1) {
        const { yaw, pitch, roll } = patchGaze(frame.gaze, target);
        frame.aim(yaw, pitch, weight(amount), roll);
      },
      eye(side, patch, amount = 1) {
        const which = eyeIndex(side);
        const t = weight(amount);
        frame.changeEyes((e, i) =>
          which === -1 || which === i ? blendEyes(e, patchEye(e, patch), t) : e,
        );
      },
      close(side, amount) {
        frame.shut(weight(amount), eyeIndex(side));
      },
    };

    handler(progress, tools);
    if (!validGaze(frame.gaze) || !frame.eyes.every(validEye)) {
      throw new RangeError("Invalid gaze or eye in pose()");
    }
    if (movement) {
      // An explicit ground target is independent of body takeover.
      frame.move(movement, 1);
    }
  }

  return { id: "custom", duration, pose };
}

function defineState(options: StateOptions): CustomState {
  checkDefinition(
    options,
    ["name", "duration", "enter", "posterAt", "follow", "allowActions", "pose"],
    "state",
  );
  const base = source(options.duration, options.pose, (frame) => ({ blink: frame.scheduleBlink }));
  const { enter = ENTER, posterAt = 0, follow = false, allowActions = true } = options;
  if (typeof follow !== "boolean" || typeof allowActions !== "boolean") {
    throw new TypeError("Invalid state flags");
  }
  checkNumber(posterAt, "posterAt", 0, base.duration);
  if (posterAt === base.duration) {
    throw new RangeError("posterAt must be inside the loop");
  }
  const clip = createClip({
    ...base,
    morph: checkNumber(enter, "enter", 0),
    poster: posterAt / base.duration,
    follow,
    allowActions,
  });
  return Object.freeze({ kind: "state", name: options.name ?? "custom", [CLIP]: clip });
}

function defineAction(options: ActionOptions): CustomAction {
  checkDefinition(
    options,
    ["name", "duration", "handoff", "takeover", "direction", "protectBlink", "adapt", "pose"],
    "action",
  );
  const base = source(options.duration, options.pose, (frame) => ({ direction: frame.direction }));
  const {
    handoff = HANDOFF,
    takeover = 0,
    direction = "same",
    adapt = false,
    protectBlink,
  } = options;
  if ((direction !== "same" && direction !== "opposite") || typeof adapt !== "boolean") {
    throw new TypeError("Invalid action flags");
  }
  if (protectBlink !== undefined) {
    checkFields(protectBlink, ["until", "tail"], "protectBlink");
    checkNumber(protectBlink.until, "until", 0, 1);
    if (protectBlink.tail !== undefined) {
      checkNumber(protectBlink.tail, "tail", 0);
    }
  }
  const clip = createClip({
    ...base,
    loop: false,
    poster: 0,
    morph: checkNumber(handoff, "handoff", 0),
    direction,
    adapt,
    takeover: checkNumber(takeover, "takeover", 0, 1),
    ...(protectBlink ? { protectBlink: { ...protectBlink } } : {}),
  });
  return Object.freeze({ kind: "action", name: options.name ?? "custom", [CLIP]: clip });
}

export { defineState, defineAction, clipOf };
export type {
  CustomAction,
  CustomState,
  ActionOptions,
  StateOptions,
  ActionPose,
  StatePose,
  MotionPose,
};
