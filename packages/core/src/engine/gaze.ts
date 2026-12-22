import { clamp, easings, lerp } from './math.js'

/** Gaze override applied on top of a pose or expression. */
interface Look {
  /** Target horizontal rotation in degrees. */
  yaw: number
  /** Target vertical rotation in degrees. */
  pitch: number
  /** Blend from the pose direction at 0 to the target direction at 1. */
  mix: number
  /** Additional rotation in degrees subtracted from yaw after blending. */
  spin: number
  /** Automatic gaze drift multiplier. Use 0 to disable drift. */
  wander: number
  /** Blink strength from 0 (disabled) to 1 (full). Defaults to 1. */
  blink?: number
}

/** Compute a gaze target from the elapsed seconds since the script started. */
type GazeScript = (t: number) => Look

/** Normalized pointer position and progress through a turn toward it. */
interface Aim {
  /** Horizontal offset in [-1, 1], positive to the right. */
  nx: number
  /** Vertical offset in [-1, 1], positive downward. */
  ny: number
  /** Turn progress from 0 at the starting pose to 1 at the target. */
  turnProgress: number
  /** Set to `true` while tracking a pointer to suppress automatic gaze drift. */
  pointer: boolean
}

const YAW_MAX = 16
const PITCH_MAX = 13

const PITCH = 10
const TURN = 26
const SPIN = 360

/** The pose keeps its own direction, drift and blinks. */
const NATURAL_LOOK: Look = {
  yaw: 0,
  pitch: 0,
  mix: 0,
  spin: 0,
  wander: 1,
}

/** Duration in seconds of the turn into or out of pointer tracking. */
const TURN_TIME = 1.1

/** Duration of the full turn produced by `spinLook`, in seconds. */
const SPIN_TIME = 1.5

function lerpLook(a: Look, b: Look, t: number): Look {
  // Interpolate each target's contribution to the pose, including its weight.
  const mix = lerp(a.mix, b.mix, t)
  const weight = mix > 0 ? (b.mix * t) / mix : t

  return {
    yaw: lerp(a.yaw, b.yaw, weight),
    pitch: lerp(a.pitch, b.pitch, weight),
    mix,
    spin: lerp(a.spin, b.spin, t),
    wander: lerp(a.wander, b.wander, t),
    ...(a.blink === undefined && b.blink === undefined
      ? {}
      : { blink: lerp(a.blink ?? 1, b.blink ?? 1, t) }),
  }
}

/** Gaze script that makes one full turn over `SPIN_TIME` seconds and settles into the pose. */
const spinLook: GazeScript = (t) => ({
  yaw: 0,
  pitch: 0,
  mix: 0,
  spin: SPIN * (1 - easings.easeInOutCubic(clamp(t / SPIN_TIME))),
  wander: 1,
})

/** Convert normalized pointer offsets and turn progress into a gaze target for `setLook`. */
function lookTarget({ nx, ny, turnProgress, pointer }: Aim): Look {
  return {
    yaw: -TURN + nx * YAW_MAX,
    pitch: PITCH - ny * PITCH_MAX,
    mix: turnProgress,
    spin: SPIN * (1 - turnProgress),
    wander: pointer ? 0 : 1,
  }
}

export {
  NATURAL_LOOK,
  YAW_MAX,
  PITCH_MAX,
  PITCH,
  TURN,
  SPIN,
  TURN_TIME,
  SPIN_TIME,
  lerpLook,
  spinLook,
  lookTarget,
}
export type { Look, GazeScript, Aim }
