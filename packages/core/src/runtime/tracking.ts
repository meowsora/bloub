import { NATURAL_LOOK, TURN_TIME, lookTarget } from '../engine/gaze.js'
import type { Look } from '../engine/gaze.js'
import { clamp, easings } from '../engine/math.js'
import { LOOK_MORPH, setLook } from '../engine/motion.js'
import type { LookScript, Motion } from '../engine/motion.js'

/** Pointer offset from the center of an avatar, normalized to half the viewport. */
interface Sight {
  readonly nx: number
  readonly ny: number
  /** False while the pointer is outside the page. */
  readonly pointer: boolean
}

/** A turn toward the pointer and its start time. */
interface Aim {
  readonly since: number
}

/** Point the gaze at the pointer. The first turn from a natural gaze is a full spin. */
function aimAt(motion: Motion, aim: Aim | null, sight: Sight, now: number): { motion: Motion; aim: Aim } {
  const { to, at, duration } = motion.look
  // Continue from an active script or an unfinished release instead of spinning again.
  const turn = aim ?? { since: to === NATURAL_LOOK && now - at >= duration ? now : -Infinity }
  const turnProgress = easings.easeOutQuint(clamp((now - turn.since) / TURN_TIME))

  // The first target already faces forward. Only smooth subsequent samples.
  const smoothing = now === turn.since ? 0 : LOOK_MORPH
  return { motion: setLook(motion, lookTarget({ ...sight, turnProgress }), now, smoothing), aim: turn }
}

/** Turn from the pointer back to a script or the natural gaze. */
function release(motion: Motion, target: Look | LookScript | null, now: number): Motion {
  return setLook(motion, target, now, TURN_TIME)
}

export { aimAt, release }
export type { Aim, Sight }
