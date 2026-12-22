import { EXPRESSION_BY_ID } from '../engine/expressions.js'
import { TIME_EPSILON } from '../engine/cycles.js'
import { HALF_VIEWBOX } from '../engine/geometry.js'
import {
  LOOK_MORPH,
  SHAPE_MORPH,
  createMotion,
  enterState,
  isSettled,
  restartState,
  setExpression,
  setLook,
  setShape,
} from '../engine/motion.js'
import type { LookScript, Motion } from '../engine/motion.js'
import { sampleMotion } from '../engine/sample.js'
import { DEFAULT_SHAPE, SHAPE_BY_ID } from '../engine/shapes.js'
import { STATE_BY_ID } from '../engine/states.js'
import { equalContent } from './equal.js'
import { snapshotCycle, snapshotExpression } from './options.js'
import { createSession } from './session.js'
import type { Model } from './session.js'
import { PIXEL_TOLERANCE, stabilizeEyes } from './subpixel.js'
import { advance, enterBlock, openingState, playFromStart } from './timeline.js'
import type { Cursor, Program } from './timeline.js'
import { aimAt, release } from './tracking.js'
import type { Aim, Sight } from './tracking.js'
import type { AvatarFrame, AvatarOptions, BlockPosition } from './types.js'

type Settings = ReturnType<typeof settings>

interface PlayerState {
  readonly props: Settings
  readonly clock: number
  /** Null for a single state. */
  readonly cursor: Cursor | null
  readonly motion: Motion
  /** The script to return to once the pointer stops driving the gaze. */
  readonly gaze: LookScript | null
  readonly aim: Aim | null
  /** Clock time until which a custom layer keeps a paused avatar moving. */
  readonly heldUntil: number
  /** Eye movement in SVG units that is too small to draw. */
  readonly tolerance: number
}

function settings(props: AvatarOptions, before?: { program: Program }) {
  const { state, cycle, shape = DEFAULT_SHAPE, expression } = props
  let program: Program = { kind: 'state', state: state ?? 'idle' }

  if (state === undefined && cycle?.length) {
    program = { kind: 'cycle', blocks: snapshotCycle(cycle)! }
  }

  return {
    ...props,
    program: before && equalContent(before.program, program) ? before.program : program,
    radii: SHAPE_BY_ID.get(shape)?.radii ?? null,
    face:
      typeof expression === 'object'
        ? snapshotExpression(expression)
        : (EXPRESSION_BY_ID.get(expression ?? '') ?? null),
    frozen: props.frozenAt !== undefined,
  }
}

/** Reconstruct playback at a time measured from the start of the program. */
function play({ program, radii, face }: Settings, gaze: LookScript | null, seconds: number) {
  const motion = createMotion({ state: openingState(program), shape: radii, expression: face })
  return playFromStart(program, gaze ? setLook(motion, gaze, 0, 0) : motion, seconds)
}

function startGaze({ gaze }: Settings, since: number): LookScript | null {
  return gaze ? { script: gaze, since } : null
}

function isTracking({ follow, frozen }: Settings, motion: Motion) {
  return !!follow && !frozen && STATE_BY_ID.get(motion.run.state)!.baseFace
}

function isAdvancing({ program, playing, paused, frozen }: Settings) {
  return program.kind === 'cycle' && !!playing && !paused && !frozen
}

function create(props: AvatarOptions): PlayerState {
  const initial = settings(props)
  const gaze = startGaze(initial, 0)
  const { cursor, motion, time } = play(initial, gaze, initial.frozen ? 0 : (initial.initialPhase ?? 0))

  return {
    props: initial,
    clock: time,
    cursor,
    // The first turn toward the pointer starts from the natural gaze.
    motion: isTracking(initial, motion) ? setLook(motion, null, time, 0) : motion,
    gaze,
    aim: null,
    heldUntil: time,
    tolerance: 0,
  }
}

/** Turn away from the pointer when the state or the props no longer allow tracking. */
function endTracking(state: PlayerState): PlayerState {
  const { props, motion, aim, gaze, clock } = state
  return aim && !isTracking(props, motion)
    ? { ...state, motion: release(motion, gaze, clock), aim: null }
    : state
}

function tick(state: PlayerState, seconds: number, sight: () => Sight | undefined): PlayerState {
  const { props } = state
  const { program } = props
  const clock = state.clock + seconds
  let { cursor, motion, aim } = state

  if (cursor && program.kind === 'cycle' && isAdvancing(props)) {
    ;({ cursor, motion } = advance(program.blocks, { cursor, motion }, clock))
  }

  if (isTracking(props, motion)) {
    const target = sight()

    if (target) {
      ;({ motion, aim } = aimAt(motion, aim, target, clock))
    }
  }

  return clock === state.clock && motion === state.motion
    ? state
    : endTracking({ ...state, clock, cursor, motion, aim })
}

/** Keep the current block unless the edit removed it or changed what it shows. */
function changeProgram(state: PlayerState, props: Settings) {
  const { clock, cursor, motion } = state
  const { program: before } = state.props
  const { program, frozen } = props

  if (program.kind === 'state') {
    const enter = frozen ? restartState : enterState
    const same = program.state === motion.run.state
    return { cursor: null, motion: same ? motion : enter(motion, program.state, clock) }
  }

  const { blocks } = program

  if (cursor && before.kind === 'cycle') {
    const index = Math.min(cursor.index, blocks.length - 1)
    const kept = index === cursor.index && blocks[index]!.state === before.blocks[index]!.state
    // A block can run past its end while the cycle is stopped. Resume at the start of the next one.
    const overdue = clock - cursor.since + TIME_EPSILON >= blocks[index]!.duration
    const resuming = isAdvancing(props) && !isAdvancing(state.props)

    if (kept) {
      return resuming && overdue
        ? enterBlock(blocks, (index + 1) % blocks.length, clock, motion)
        : { cursor, motion }
    }

    return enterBlock(blocks, index, clock, motion, frozen)
  }

  return enterBlock(blocks, 0, clock, motion, frozen)
}

function changeGaze(state: PlayerState, props: Settings) {
  const { aim, clock } = state
  const script = props.gaze
  let { gaze, motion } = state

  if (script && gaze && props.gazeKey === state.props.gazeKey) {
    // An inline function is new on every render. Keep its place and use the latest one.
    if (script !== gaze.script) {
      const active = motion.look.to === gaze
      gaze = { ...gaze, script }
      motion = active ? { ...motion, look: { ...motion.look, to: gaze } } : motion
    }
  } else if (script || gaze) {
    gaze = startGaze(props, clock)
    motion = aim ? motion : setLook(motion, gaze, clock, gaze || props.frozen ? 0 : LOOK_MORPH)
  }

  return { gaze, motion }
}

function update(state: PlayerState, input: AvatarOptions): PlayerState {
  const props = settings(input, state.props)
  const { clock } = state
  // Nothing moves while frozen, so a change must be complete by the time playback resumes.
  const duration = props.frozen ? 0 : SHAPE_MORPH
  const { cursor, motion } = changeProgram(state, props)
  const { gaze, motion: looking } = changeGaze({ ...state, motion }, props)
  const shaped = setShape(looking, props.radii, clock, duration)

  return endTracking({
    ...state,
    props,
    cursor,
    gaze,
    motion: setExpression(shaped, props.face, clock, duration),
  })
}

function seek(state: PlayerState, index: number, offset: number): PlayerState {
  const { props, clock, motion } = state
  const { program } = props

  if (program.kind === 'state' || !program.blocks[index] || !Number.isFinite(offset)) {
    return state
  }

  const since = clock - Math.max(0, offset)
  return { ...state, ...enterBlock(program.blocks, index, since, motion, props.frozen) }
}

function positionOf({ props: { program }, cursor, clock }: PlayerState): BlockPosition | null {
  if (!cursor || program.kind === 'state') {
    return null
  }

  const { state, duration } = program.blocks[cursor.index]!
  const offset = clock - cursor.since
  return {
    index: cursor.index,
    offset: offset < TIME_EPSILON ? 0 : Math.min(offset, duration),
    state,
  }
}

function sameStill(a: Settings, b: Settings) {
  return (['frozenAt', 'program', 'radii', 'face', 'gaze'] as const).every((key) => a[key] === b[key])
}

const model: Model<PlayerState, AvatarFrame> = {
  tick,

  resize(state, pixels) {
    const tolerance = pixels > 0 ? ((HALF_VIEWBOX * 2) / pixels) * PIXEL_TOLERANCE : 0
    return tolerance === state.tolerance ? state : { ...state, tolerance }
  },

  // A still frame is a view. It neither reads nor changes the live transitions.
  draw({ props, clock, motion, tolerance }, before) {
    const { frozenAt } = props
    const last = before?.state.props

    if (frozenAt !== undefined) {
      if (before && last && sameStill(props, last)) {
        return before.frame
      }

      const still = play(props, startGaze(props, 0), frozenAt)
      return { pose: sampleMotion(still.motion, still.time), time: frozenAt, clock }
    }

    if (before && !last?.frozen && before.state.clock === clock && before.state.motion === motion) {
      return before.frame
    }

    const pose = sampleMotion(motion, clock)

    if (before) {
      pose.eyes = stabilizeEyes(before.frame.pose.eyes, pose.eyes, tolerance)
    }

    return { pose, time: clock, clock }
  },

  needs({ props, clock, motion, heldUntil }) {
    const { follow, frozen, paused, fps, autoPause } = props
    const tracking = isTracking(props, motion)
    const moving = !paused || tracking || clock < heldUntil || !isSettled(motion, clock)

    return {
      frames: !frozen && moving,
      fps,
      visibility: !frozen && autoPause !== false,
      size: !frozen,
      pointer: !!follow && !frozen,
      bounds: tracking,
    }
  },

  committed(state, before) {
    const position = state.cursor === before.cursor ? null : positionOf(state)

    if (position) {
      state.props.onBlockChange?.(position)
    }
  },
}

/** Create a flat avatar with its own clock. Bind it to a root SVG and update it when props change. */
function createPlayer(initial: AvatarOptions) {
  const session = createSession(create(initial), model)

  function hold(seconds: number) {
    session.change((state) => {
      const end = state.clock + seconds
      // Ignore durations that do not move the clock, or a finished layer would keep the avatar running.
      return end > Math.max(state.clock, state.heldUntil) ? { ...state, heldUntil: end } : state
    })
  }

  return {
    frame: session.frame,
    subscribe: session.subscribe,
    bind: session.bind,
    update: (props: AvatarOptions) => session.change((state) => update(state, props)),
    hold,

    seek(index: number, offset = 0) {
      if (!session.detached()) {
        session.change((state) => seek(state, index, offset))
      }
    },

    position: () => positionOf(session.state()),
  }
}

export { createPlayer }
