import type { Block } from '../engine/cycles.js'
import { EXPRESSION_BY_ID } from '../engine/expressions.js'
import type { BotExpression } from '../engine/expressions.js'
import { equalContent } from './equal.js'

/** Clock settings shared by flat and plush avatars. */
interface PlaybackOptions {
  /**
   * Freeze at a time in seconds, measured from the start of the state or cycle.
   * Use zero for the first frame or omit for live playback.
   */
  frozenAt?: number
  /** Maximum frames per second. Omit or pass zero to use the browser's refresh rate. */
  fps?: number
  /** Suspend playback offscreen or in a hidden tab. Defaults to `true`. */
  autoPause?: boolean
  /** Pause playback once transitions settle. Pointer tracking stays active. */
  paused?: boolean
  /** Starting offset in seconds, read once on mount and ignored when `frozenAt` is set. */
  initialPhase?: number
}

/** Accept dynamic values for optional inputs without widening required fields or nested objects. */
type InputProps<Props> = {
  [Key in keyof Props]: {} extends Pick<Props, Key> ? Props[Key] | undefined : Props[Key]
}

/** Omit undefined options while preserving explicit values such as null, false and zero. */
function definedOptions<Props extends object>(values: InputProps<Props>): Partial<Props> {
  const options: Partial<Props> = {}

  for (const key in values) {
    const value = values[key]

    if (value !== undefined && Object.hasOwn(values, key)) {
      options[key] = value
    }
  }

  return options
}

/**
 * Copy the playback fields of each block. Adapters call this inside their reactive scope to track
 * nested edits, and the player keeps the copy to compare against the next one.
 */
function snapshotCycle(cycle: readonly Block[] | undefined) {
  return cycle?.map(({ state, duration }) => ({ state, duration }))
}

const faces = new WeakMap<BotExpression, BotExpression>()

/**
 * Copy a custom face. Eye placement is cached by identity, so avatars share one copy per object
 * and an object edited in place gets a new one.
 */
function snapshotExpression(face: BotExpression): BotExpression {
  if (EXPRESSION_BY_ID.get(face.id) === face) {
    return face
  }

  let copy = faces.get(face)

  if (!copy || !equalContent(copy, face)) {
    copy = {
      ...face,
      gaze: { ...face.gaze },
      eyes: [{ ...face.eyes[0] }, { ...face.eyes[1] }],
    }
    faces.set(face, copy)
  }

  return copy
}

export { definedOptions, snapshotCycle, snapshotExpression }
export type { InputProps, PlaybackOptions }
