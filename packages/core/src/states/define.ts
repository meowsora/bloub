import type { ExpressionId } from "../catalog/expressions.js";
import type { Face } from "../geometry/face.js";
import { directGaze } from "./gaze.js";
import { performanceFor } from "./performance.js";
import { createPose } from "./poses.js";
import type { ActionAppearance, Appearance, Performance, Pose } from "./poses.js";

/** Maximum fraction of a gesture spent blending out its predecessor. */
const HANDOFF_LIMIT = 0.41;
/** Default response to a voice in inverse seconds, slow enough to follow phrases. */
const VOICE_RATE = 11;

type ActionDirection = "left" | "right";

/** How a loop responds to the voice level and to timed emphasis. */
interface Voice {
  /** Response rate of the level filter in inverse seconds. */
  readonly rate: number;
  /** Gesture that marks stressed words. Without one, the loop ignores speech timing. */
  readonly accent?: ActionClip | undefined;
}

/** A playable motion with its transition policy. All times are in seconds. */
interface Clip<Id extends string, Input extends Appearance> {
  readonly id: Id;
  readonly duration: number;
  /** Entry blend of a state or interruption blend of an action. */
  readonly morph: number;
  readonly handoffLimit: number;
  readonly follow: boolean;
  readonly allowActions: boolean;
  readonly voice: Voice;
  readonly direction: "same" | "opposite" | undefined;
  readonly protectBlink: { until: number; tail?: number } | undefined;
  readonly pose: (seconds: number, appearance: Input) => Pose;
  readonly durationFor: (face: Face) => number;
  /** Representative time. Omit the face for the base duration. */
  readonly posterFor: (face?: Face) => number;
}

type StateClip<Id extends string = string> = Clip<Id, Appearance>;

type ActionClip<Id extends string = string> = Clip<Id, ActionAppearance>;

interface ClipSource<Id extends string, Input extends Appearance> {
  id: Id;
  /** Duration and entry blend in seconds. Poster is a fraction of the clip. */
  duration: number;
  morph: number;
  handoffLimit?: number;
  poster?: number;
  follow?: boolean | undefined;
  allowActions?: boolean | undefined;
  voice?: Voice;
  direction?: "same" | "opposite";
  protectBlink?: { until: number; tail?: number } | undefined;
  takeover?: number;
  /** Scale duration and travel to the expression. */
  adapt?: boolean;
  /** Expressions that perform this clip with more restraint. */
  softFor?: readonly ExpressionId[];
  pose(progress: number, pose: Performance, input: Input): void;
}

function createClip<Id extends string, Input extends Appearance>(
  source: ClipSource<Id, Input>,
  loop: boolean,
): Clip<Id, Input> {
  const {
    id,
    duration,
    morph,
    poster = 0,
    handoffLimit = HANDOFF_LIMIT,
    follow = false,
    allowActions = true,
    voice = { rate: VOICE_RATE },
    direction,
    protectBlink,
    takeover = 0,
    adapt = true,
    softFor = [],
  } = source;

  function performanceOf(face: Face) {
    return performanceFor(face, softFor, loop, adapt);
  }

  function pose(seconds: number, appearance: Input): Pose {
    const elapsed = Math.max(0, seconds);
    const progress = (loop ? elapsed % duration : Math.min(elapsed, duration)) / duration;
    const profile = performanceOf(appearance.character);
    const frame = createPose(appearance, profile, { progress, duration, elapsed, takeover });
    if (follow) {
      frame.gaze = directGaze(frame.gaze, appearance.look);
    }
    source.pose(progress, frame, appearance);
    const { gaze, gap, eyes, stance } = frame;
    return { gaze, gap, eyes, stance };
  }

  function durationFor(face: Face) {
    return duration * performanceOf(face).time;
  }

  return {
    id,
    duration,
    morph,
    handoffLimit,
    follow,
    allowActions,
    voice,
    direction,
    protectBlink,
    pose,
    durationFor,
    posterFor: (face) => poster * (face ? durationFor(face) : duration),
  };
}

function createStateClip<Id extends string>(source: ClipSource<Id, Appearance>): StateClip<Id> {
  return createClip(source, true);
}

function createActionClip<Id extends string>(
  source: ClipSource<Id, ActionAppearance>,
): ActionClip<Id> {
  return createClip(source, false);
}

export { VOICE_RATE, createActionClip, createStateClip };
export type { ActionClip, ActionDirection, StateClip };
