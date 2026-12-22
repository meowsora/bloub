import { TIME_EPSILON, blockAt, offsetOf, totalDuration } from '../engine/cycles.js'
import type { Block } from '../engine/cycles.js'
import { enterState, restartState } from '../engine/motion.js'
import type { Motion } from '../engine/motion.js'
import type { StateId } from '../engine/states.js'

/** What an avatar plays. A nonempty cycle repeats, while a single state runs on its own. */
type Program =
  | { readonly kind: 'state'; readonly state: StateId }
  | { readonly kind: 'cycle'; readonly blocks: readonly Block[] }

/** The current block and the clock time at which it started. Its progress is the difference. */
interface Cursor {
  readonly index: number
  readonly since: number
}

interface Playhead {
  readonly cursor: Cursor
  readonly motion: Motion
}

// Bound the work when a stalled frame spans thousands of tiny blocks.
const MAX_BOUNDARIES = 256

/** Start a block at `since` seconds. A repeated state plays again from its first pose, as does a snap. */
function enterBlock(
  blocks: readonly Block[],
  index: number,
  since: number,
  motion: Motion,
  snap = false,
): Playhead {
  const { state } = blocks[index]!
  const enter = snap || state === motion.run.state ? restartState : enterState
  return { cursor: { index, since }, motion: enter(motion, state, since) }
}

/**
 * Cross every block boundary up to `now`. Live playback, a starting offset and still frames all
 * come through here, so each state is entered at the same moment with the same gaze.
 */
function advance(blocks: readonly Block[], start: Playhead, now: number): Playhead {
  const limit = Math.max(blocks.length, MAX_BOUNDARIES)
  let head = start

  for (let crossed = 0; ; crossed++) {
    const { index, since } = head.cursor
    const duration = Math.max(0, blocks[index]!.duration)

    if (now + TIME_EPSILON < since + duration || !(totalDuration(blocks) > 0)) {
      return head
    }

    if (crossed === limit) {
      const position = blockAt(blocks, offsetOf(blocks, index) + now - since)
      return enterBlock(blocks, position.index, now - position.elapsed, head.motion)
    }

    head = enterBlock(blocks, (index + 1) % blocks.length, since + duration, head.motion)
  }
}

/** Play a program from the start. Cycle times wrap in both directions, so return the actual time. */
function playFromStart(program: Program, motion: Motion, seconds: number) {
  if (program.kind === 'state') {
    return { cursor: null, motion, time: seconds }
  }

  const { blocks } = program
  const { index, elapsed } = blockAt(blocks, seconds)
  const time = offsetOf(blocks, index) + elapsed
  return { ...advance(blocks, { cursor: { index: 0, since: 0 }, motion }, time), time }
}

/** The state shown at the very start of a program. */
function openingState(program: Program): StateId {
  return program.kind === 'state' ? program.state : program.blocks[0]!.state
}

export { advance, enterBlock, openingState, playFromStart }
export type { Cursor, Program }
