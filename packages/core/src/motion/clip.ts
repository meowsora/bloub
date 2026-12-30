import type { ExpressionId } from "../catalog/expressions.js";
import type { Face } from "../geometry/face.js";
import { directGaze } from "./look.js";
import { resolveMotionProfile } from "./motion-profile.js";
import { createPoseRig } from "./pose-rig.js";
import type { ActionAppearance, Appearance, PoseRig, Pose } from "./pose-rig.js";

/** Maximum fraction of an action spent blending out its predecessor. */
const HANDOFF_LIMIT = 0.41;
/** Default response to a voice in inverse seconds, slow enough to follow phrases. */
const VOICE_RATE = 11;

type ActionDirection = "left" | "right";

/** How a loop responds to the voice level and to timed emphasis. */
interface Voice {
  /** Response rate of the level filter in inverse seconds. */
  readonly rate: number;
  /** Action that marks stressed words. Without one, the loop ignores speech timing. */
  readonly accent?: ActionClip | undefined;
}

/** A playable motion with its transition policy. All times are in seconds. */
interface Clip<Id extends string, Input extends Appearance> {
  readonly id: Id;
  readonly duration: number;
  /** Entry blend of a state or interruption blend of an action. */
  readonly transition: number;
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

/** An action to play, with an optional side for directional ones. */
interface ActionRequest {
  readonly clip: ActionClip;
  readonly direction?: ActionDirection | undefined;
}

interface ClipSource<Id extends string, Input extends Appearance> {
  id: Id;
  /** Duration and entry blend in seconds. Poster is a fraction of the clip. */
  duration: number;
  transition: number;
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
  pose(progress: number, pose: PoseRig, input: Input): void;
}

function createClip<Id extends string, Input extends Appearance>(
  source: ClipSource<Id, Input>,
  { loop }: { loop: boolean },
): Clip<Id, Input> {
  const {
    id,
    duration,
    transition,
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

  function profileOf(face: Face) {
    return resolveMotionProfile(face, { softFor, loop, adapt });
  }

  function pose(seconds: number, appearance: Input): Pose {
    const elapsed = Math.max(0, seconds);
    const progress = (loop ? elapsed % duration : Math.min(elapsed, duration)) / duration;
    const profile = profileOf(appearance.restingFace);
    const rig = createPoseRig(appearance, profile, { progress, duration, elapsed, takeover });
    if (follow) {
      rig.gaze = directGaze(rig.gaze, appearance.look);
    }
    source.pose(progress, rig, appearance);
    const { gaze, gap, eyes, stance } = rig;
    return { gaze, gap, eyes, stance };
  }

  function durationFor(face: Face) {
    return duration * profileOf(face).time;
  }

  return {
    id,
    duration,
    transition,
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
  return createClip(source, { loop: true });
}

function createActionClip<Id extends string>(
  source: ClipSource<Id, ActionAppearance>,
): ActionClip<Id> {
  return createClip(source, { loop: false });
}

export { VOICE_RATE, createActionClip, createStateClip };
export type { ActionClip, ActionDirection, ActionRequest, StateClip };
