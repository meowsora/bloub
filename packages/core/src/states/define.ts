import type { Face } from "../geometry/face.js";
import { directGaze } from "./gaze.js";
import { performanceFor } from "./performance.js";
import { createPose } from "./poses.js";
import type { ActionAppearance, Appearance, Performance, Pose } from "./poses.js";

/** Maximum fraction of a gesture spent blending out its predecessor. */
const HANDOFF_LIMIT = 0.41;

type ActionDirection = "left" | "right";

interface ClipSource<Id extends string, Input extends Appearance> {
  id: Id;
  /** Duration and entry blend in seconds. Poster is a fraction of the clip. */
  duration: number;
  morph: number;
  handoffLimit?: number;
  poster?: number;
  follow?: boolean | undefined;
  allowActions?: boolean | undefined;
  direction?: "same" | "opposite";
  protectBlink?: { until: number; tail?: number } | undefined;
  takeover?: number;
  adapt?: boolean;
  pose(progress: number, pose: Performance, input: Input): void;
}

function createClip<Id extends string, Input extends Appearance>(
  source: ClipSource<Id, Input>,
  loop: boolean,
) {
  const {
    id,
    duration,
    morph,
    poster = 0,
    handoffLimit = HANDOFF_LIMIT,
    follow = false,
    allowActions = true,
    direction,
    protectBlink,
    takeover = 0,
    adapt = true,
  } = source;

  function pose(seconds: number, appearance: Input): Pose {
    const elapsed = Math.max(0, seconds);
    const progress = (loop ? elapsed % duration : Math.min(elapsed, duration)) / duration;
    const profile = performanceFor(appearance.character, id, loop, adapt);
    const frame = createPose(appearance, profile, { progress, duration, elapsed, takeover });
    if (follow) {
      frame.gaze = directGaze(frame.gaze, appearance.look);
    }
    source.pose(progress, frame, appearance);
    const { gaze, gap, eyes, stance } = frame;
    return { gaze, gap, eyes, stance };
  }

  function durationFor(face: Face) {
    return duration * performanceFor(face, id, loop, adapt).time;
  }

  return {
    id,
    duration,
    morph,
    handoffLimit,
    follow,
    allowActions,
    direction,
    protectBlink,
    pose,
    durationFor,
    /** Representative time in seconds. Omit the face for the base duration. */
    posterFor: (face?: Face) => poster * (face ? durationFor(face) : duration),
  };
}

function createStateClip<Id extends string>(source: ClipSource<Id, Appearance>) {
  return createClip(source, true);
}

function createActionClip<Id extends string>(source: ClipSource<Id, ActionAppearance>) {
  return createClip(source, false);
}

type StateClip<Id extends string = string> = ReturnType<typeof createStateClip<Id>>;

type ActionClip<Id extends string = string> = ReturnType<typeof createActionClip<Id>>;

export { createActionClip, createStateClip };
export type { ActionClip, ActionDirection, StateClip };
