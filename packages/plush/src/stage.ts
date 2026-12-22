import {
  createMotion,
  enterState,
  isSettled,
  restartState,
  sampleMotion,
  setExpression,
  setLook,
  setShape,
} from '@meowsora/bloub-core'
import type { Motion } from '@meowsora/bloub-core'
import { SHAPE_MORPH, lookAt, snapshotExpression } from '@meowsora/bloub-core/internal'
import { aimAt, equalContent, release } from '@meowsora/bloub-core/runtime'
import type { Aim, AvatarFrame, Sight } from '@meowsora/bloub-core/runtime'
import { NEUTRAL, plushExpression } from './appearance.js'
import type { PlushLook, PlushProps, TextureStatus } from './appearance.js'
import type { PlushState } from './catalogue.js'
import { NO_PAD_FADE, dotsToggle, effectsSettled, padFadeToggle, settledEffects } from './effects.js'
import type { Effects, PadPair } from './effects.js'
import { finalBody, visibleBody } from './presentation.js'
import type { Presentation } from './presentation.js'
import { PLUSH_MOTIONS, entryTime, failedPads, shakeHead } from './states.js'
import type { TextureNeeds } from './textures.js'
import type { TintChoice } from './tints.js'

/** The complete state of a plush avatar. Every change produces a new one. */
interface Stage {
  readonly props: PlushProps
  readonly mounted: boolean
  readonly clock: number
  readonly motion: Motion
  readonly aim: Aim | null
  readonly effects: Effects
  /** The requested look. It can differ from the one on screen until its textures are ready. */
  readonly wanted: PlushLook
  /** Counts selections and retries, so earlier failures are loaded again. */
  readonly attempt: number
  readonly presentation: Presentation
  /** Progress of the requested body and its visible eyes. */
  readonly status: TextureStatus
  readonly needs: TextureNeeds
  readonly tint: TintChoice | null
  /** Status reports begin after the app has received its mounted avatar. */
  readonly reporting: boolean
  /** Shorter rendered side in CSS pixels, once measured. */
  readonly displaySize: number | undefined
  /** Eye movement in SVG units that is too small to draw. */
  readonly tolerance: number
}

/** The parts of a stage that only exist while it is mounted. */
const UNMOUNTED = {
  mounted: false,
  presentation: { kind: 'static' },
  status: 'loading',
  needs: { requests: [], keep: new Set<string>(), attempt: 0 },
  tint: null,
  reporting: false,
  displaySize: undefined,
} as const satisfies Partial<Stage>

function stateOf({ state = 'idle' }: PlushProps): PlushState {
  return state
}

function isFrozen({ frozenAt }: PlushProps) {
  return frozenAt !== undefined
}

function isTracking(props: PlushProps) {
  return !!props.follow && stateOf(props) === 'idle' && !isFrozen(props)
}

function normalize(props: PlushProps): PlushProps {
  const { expression } = props
  return typeof expression === 'object'
    ? { ...props, expression: snapshotExpression(expression) }
    : { ...props }
}

function faceFor({ eyeScale, expression, size, ...props }: PlushProps, look: PlushLook) {
  const face = PLUSH_MOTIONS[stateOf(props)].face?.(look.face ?? NEUTRAL)
  return face ?? plushExpression(look.face, expression, eyeScale === undefined ? size : undefined)
}

function padsFor(state: PlushState, look: PlushLook): PadPair {
  return state === 'failed' ? failedPads(look.pads, look.face ?? NEUTRAL) : look.pads
}

function visibleLook({ presentation, clock, wanted }: Stage) {
  return visibleBody(presentation, clock)?.look ?? wanted
}

/** Whether the flat avatar stands in for the visible look. */
function isFlat({ mounted, presentation, status, wanted }: Stage) {
  const incomplete = status !== 'ready' && finalBody(presentation)?.look.key === wanted.key
  return mounted && (presentation.kind === 'flat' || incomplete)
}

/** Without textures, thinking uses the flat animation of three dots. */
function engineState(props: PlushProps, flat: boolean) {
  const state = stateOf(props)
  return flat && state === 'thinking' ? state : PLUSH_MOTIONS[state].engine
}

/** The pose a look settles into, whatever is on screen now. */
function settledPose({ props, clock }: Stage, look: PlushLook, flat = false): AvatarFrame {
  const time = props.frozenAt ?? clock
  const motion = createMotion({
    state: engineState(props, flat),
    shape: look.radii,
    expression: faceFor(props, look),
  })
  const pose = sampleMotion(setLook(motion, PLUSH_MOTIONS[stateOf(props)].look, time, 0), time)
  return { pose, time, clock }
}

function createStage(input: PlushProps, describe: (props: PlushProps) => PlushLook): Stage {
  const props = normalize(input)
  const state = stateOf(props)
  const wanted = describe(props)
  const { engine, look } = PLUSH_MOTIONS[state]
  const motion = createMotion({ state: engine, shape: wanted.radii, expression: faceFor(props, wanted) })
  const target = state === 'failed' && !isFrozen(props) ? shakeHead(look, 0) : look

  return {
    ...UNMOUNTED,
    props,
    clock: isFrozen(props) ? 0 : (props.initialPhase ?? 0),
    // The first turn toward the pointer starts from the natural gaze.
    motion: isTracking(props) ? motion : setLook(motion, target, 0, 0),
    aim: null,
    effects: settledEffects(state),
    wanted,
    attempt: 0,
    tolerance: 0,
  }
}

/** Match the face, outline and effects to the body on screen, which `before` may still show differently. */
function matchVisible(stage: Stage, before: Stage): Stage {
  const { props, clock, presentation } = stage
  const look = visibleLook(stage)
  const frozen = isFrozen(props)
  const replaced = look.key !== visibleLook(before).key
  const engine = engineState(props, isFlat(stage))
  // A transition hides the change behind its own motion. Otherwise swap the face with the texture.
  const duration = frozen || (replaced && presentation.kind !== 'changing') ? 0 : SHAPE_MORPH
  let { motion, effects } = stage

  if (engine !== motion.run.state) {
    motion = (frozen ? restartState : enterState)(motion, engine, clock)
  }

  motion = setShape(motion, look.radii, clock, duration)
  motion = setExpression(motion, faceFor(props, look), clock, duration)

  if (replaced) {
    // A crossfade belongs to the eyes of one body.
    effects = { ...effects, pads: NO_PAD_FADE }
  }

  const revealed = before.props.eyeScale === 0 && props.eyeScale !== 0

  if (effects.zs.on && effects.zs.from !== 1 && (replaced || revealed)) {
    // Only fade out open eyes that were visible on this body.
    effects = { ...effects, zs: { ...effects.zs, from: 1 } }
  }

  return motion === stage.motion && effects === stage.effects ? stage : { ...stage, motion, effects }
}

/** Start the gaze and effects of a new plush state. */
function enterPlushState(stage: Stage, previous: PlushState): Stage {
  const { props, clock, motion, effects } = stage
  const state = stateOf(props)
  const { look } = PLUSH_MOTIONS[state]

  if (isFrozen(props)) {
    return { ...stage, motion: setLook(motion, look, clock, 0), effects: settledEffects(state) }
  }

  const visible = visibleLook(stage)
  const outgoing = padsFor(previous, visible)
  const gaze =
    state === 'failed'
      ? setLook(motion, shakeHead(lookAt(motion, clock), clock), clock, 0)
      : setLook(motion, look, clock, entryTime(state))

  return {
    ...stage,
    motion: gaze,
    effects: {
      dots: dotsToggle(effects.dots, state === 'thinking', clock, state),
      zs: dotsToggle(effects.zs, state === 'asleep', clock, state),
      pads:
        outgoing === padsFor(state, visible) ? effects.pads : padFadeToggle(effects.pads, outgoing, clock),
    },
  }
}

/** Apply new props, except for the textures they need. Equal props return the same stage. */
function changeProps(stage: Stage, input: PlushProps, describe: (props: PlushProps) => PlushLook): Stage {
  const props = normalize(input)

  if (equalContent(stage.props, props)) {
    return stage
  }

  const wanted = describe(props)
  const previous = stateOf(stage.props)
  const selected = wanted.key !== stage.wanted.key
  const next = selected ? { ...stage, props, wanted, attempt: stage.attempt + 1 } : { ...stage, props }
  return stateOf(props) === previous ? next : enterPlushState(next, previous)
}

/** Turn away from the pointer when the props no longer allow tracking. */
function endTracking(stage: Stage): Stage {
  const { props, aim, motion, clock } = stage

  if (!aim || isTracking(props)) {
    return stage
  }

  // Another state has already chosen where to look.
  const idle = stateOf(props) === 'idle'
  return { ...stage, aim: null, motion: idle ? release(motion, PLUSH_MOTIONS.idle.look, clock) : motion }
}

/** Move the clock and follow the pointer. */
function advanceClock(stage: Stage, seconds: number, sight: () => Sight | undefined): Stage {
  const clock = stage.clock + seconds
  const target = isTracking(stage.props) ? sight() : undefined

  if (target) {
    return { ...stage, clock, ...aimAt(stage.motion, stage.aim, target, clock) }
  }

  return seconds === 0 ? stage : { ...stage, clock }
}

/** Whether a paused avatar has nothing left to finish. */
function isResting({ presentation, clock, motion, effects }: Stage) {
  return presentation.kind !== 'changing' && effectsSettled(effects, clock) && isSettled(motion, clock)
}

export {
  UNMOUNTED,
  advanceClock,
  changeProps,
  createStage,
  endTracking,
  isFlat,
  isFrozen,
  isResting,
  isTracking,
  matchVisible,
  padsFor,
  settledPose,
  stateOf,
  visibleLook,
}
export type { Stage }
