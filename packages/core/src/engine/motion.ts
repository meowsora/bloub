import { blend } from './contour.js'
import type { Point } from './contour.js'
import { DEFAULT_EXPRESSION, EXPRESSION_BY_ID, blendExpression, blendFace } from './expressions.js'
import type { BotExpression } from './expressions.js'
import { eyeOffset } from './eyeFit.js'
import { liveliness } from './face.js'
import { NATURAL_LOOK, lerpLook } from './gaze.js'
import type { GazeScript, Look } from './gaze.js'
import { TAU, clamp, easings, lerp } from './math.js'
import { DEFAULT_SHAPE, SHAPE_BY_ID } from './shapes.js'
import { rotationAt, STATE_BY_ID } from './states.js'
import type { Pose, StateDef, StateId } from './states.js'

type Radii = readonly number[]

/** A state and the time at which its pose started. */
interface Run {
  readonly state: StateId
  readonly since: number
}

/** The pose and eye placement on screen when a transition was interrupted. */
interface CapturedPose {
  readonly pose: Pose
  readonly offset: Point
}

/** Blend into the current state. An outgoing state keeps moving while it fades. */
interface Entry {
  readonly from: Run | CapturedPose
  /** Full turns that keep the blend on the shortest arc. */
  readonly turn: number
}

/** A blend between values. Source weights let interrupted blends reuse cached eye corrections. */
interface Morph<T> {
  readonly from: T
  readonly to: T
  readonly at: number
  readonly duration: number
  readonly sources: ReadonlyMap<T, number>
}

/** A gaze computed from time. `length` keeps a paused avatar moving until the script has finished. */
interface LookScript {
  readonly script: GazeScript
  readonly since: number
  readonly length?: number
}

interface LookTrack {
  readonly from: Look
  readonly to: Look | LookScript
  readonly at: number
  readonly duration: number
}

/**
 * Every transition in progress, on one clock measured in seconds. Changes return a new motion,
 * so the same value sampled at the same time always draws the same frame.
 */
interface Motion {
  readonly run: Run
  readonly entry: Entry | null
  readonly blinkAt: number
  readonly shape: Morph<Radii>
  readonly face: Morph<BotExpression>
  readonly look: LookTrack
}

/** Starting pose for a new motion. */
interface MotionOptions {
  /** Starting state. Defaults to `idle`. */
  state?: StateId
  /** Sampled radii from a `BotShape`, or `null` for the state silhouette. */
  shape?: Radii | null
  /** Base face, or `null` for the state face. */
  expression?: BotExpression | null
  /** Time at which the state started. Defaults to zero. */
  since?: number
}

/** Duration of shape and expression transitions in seconds. */
const SHAPE_MORPH = 0.45

/** Default duration of a gaze transition in seconds. */
const LOOK_MORPH = 0.24

const FORCED_BLINK = 0.2
const VISIBLE = 0.01
const CIRCLE = SHAPE_BY_ID.get(DEFAULT_SHAPE)!.radii
const NEUTRAL = EXPRESSION_BY_ID.get(DEFAULT_EXPRESSION)!

function settled<T>(value: T): Morph<T> {
  return {
    from: value,
    to: value,
    at: -Infinity,
    duration: 0,
    sources: new Map(),
  }
}

/**
 * Describe an avatar at rest in one state.
 *
 * @example
 * ```ts
 * import { createMotion, enterState, sampleMotion } from '@meowsora/bloub-core'
 *
 * const idle = createMotion()
 * const wink = enterState(idle, 'wink', 1)
 * const frame = sampleMotion(wink, 1.5)
 * ```
 */
function createMotion({ state = 'idle', shape, expression, since = 0 }: MotionOptions = {}): Motion {
  return {
    run: { state, since },
    entry: null,
    blinkAt: -Infinity,
    shape: settled(shape ?? CIRCLE),
    face: settled(expression ?? NEUTRAL),
    look: { from: NATURAL_LOOK, to: NATURAL_LOOK, at: -Infinity, duration: 0 },
  }
}

function progress({ at, duration }: { at: number; duration: number }, now: number) {
  return now - at >= duration ? 1 : easings.easeOutQuint(clamp((now - at) / duration))
}

function retarget<T>(track: Morph<T>, to: T, visible: T, now: number, duration: number): Morph<T> {
  const t = progress(track, now)
  const sources = new Map<T, number>()

  for (const [source, weight] of track.sources) {
    const remaining = weight * (1 - t)

    if (remaining > 1e-9) {
      sources.set(source, remaining)
    }
  }

  if (t > 0) {
    sources.set(track.to, (sources.get(track.to) ?? 0) + t)
  }

  return { from: visible, to, at: now, duration, sources }
}

function shapeAt({ shape }: Motion, now: number): Radii {
  const t = progress(shape, now)
  return t === 1 ? shape.to : shape.to.map((r, i) => lerp(shape.from[i] ?? r, r, t))
}

function faceAt({ face }: Motion, now: number): BotExpression {
  const t = progress(face, now)
  return t === 1 ? face.to : blendExpression(face.from, face.to, t)
}

/**
 * Change the base shape at `now` seconds. Pass `null` to use the state's own shape.
 * Reuse radius arrays to share eye placement corrections between avatars. A zero duration snaps.
 */
function setShape(motion: Motion, radii: Radii | null, now = 0, duration = SHAPE_MORPH): Motion {
  const to = radii ?? CIRCLE
  return to === motion.shape.to
    ? motion
    : { ...motion, shape: retarget(motion.shape, to, shapeAt(motion, now), now, duration) }
}

/**
 * Change the base face at `now` seconds. Pass `null` to use the state's own face.
 * Expressions are compared by identity, so pass a new object for a new face. A zero duration snaps.
 */
function setExpression(
  motion: Motion,
  expression: BotExpression | null,
  now = 0,
  duration = SHAPE_MORPH,
): Motion {
  const to = expression ?? NEUTRAL
  return to === motion.face.to
    ? motion
    : { ...motion, face: retarget(motion.face, to, faceAt(motion, now), now, duration) }
}

function isFinite({ yaw, pitch, mix, spin, wander, blink = 1 }: Look) {
  return Number.isFinite(yaw + pitch + mix + spin + wander + blink)
}

function resolveLook(target: Look | LookScript, now: number): Look {
  if (!('script' in target)) {
    return target
  }

  const look = target.script(Math.max(0, now - target.since))
  return isFinite(look) ? look : NATURAL_LOOK
}

function lookAt({ look }: Motion, now: number): Look {
  const to = resolveLook(look.to, now)
  const t = progress(look, now)
  return t === 1 ? to : lerpLook(look.from, to, t)
}

/**
 * Blend toward a gaze target or script starting at `now` seconds. Pass `null` to restore natural gaze.
 * The duration is in seconds and defaults to 0.24. Use zero to snap. Non-finite targets are ignored.
 */
function setLook(
  motion: Motion,
  target: Look | LookScript | null,
  now: number,
  duration = LOOK_MORPH,
): Motion {
  const to = target ?? NATURAL_LOOK

  if (!('script' in to) && !isFinite(to)) {
    return motion
  }

  return { ...motion, look: { from: lookAt(motion, now), to, at: now, duration } }
}

function posed(def: StateDef, t: number, shape: Radii, face: BotExpression): Pose {
  const pose = def.pose(t)

  if (def.baseBody && shape !== CIRCLE) {
    pose.sil = { ...pose.sil, radii: shape }
  }

  if (def.baseFace && face !== NEUTRAL) {
    pose.gaze = face.gaze
    pose.split = face.split
    pose.eyes = face.eyes
  }

  return pose
}

function blendPose(a: Pose, b: Pose, t: number, turnOffset: number): Pose {
  const out = 1 - t
  const badge = a.notif ?? b.notif

  return {
    sil: blend(a.sil, b.sil, t, turnOffset),
    offX: lerp(a.offX, b.offX, t),
    offY: lerp(a.offY, b.offY, t),
    ...blendFace(a, b, t),
    eyeAlpha: lerp(a.eyeAlpha, b.eyeAlpha, t),
    bodyAlpha: lerp(a.bodyAlpha, b.bodyAlpha, t),
    dots: [
      ...a.dots.map((d) => ({ ...d, opacity: d.opacity * out })),
      ...b.dots.map((d) => ({ ...d, opacity: d.opacity * t })),
    ],
    arcs: [
      ...a.arcs.map((r, i) => ({ ...r, id: `a${i}`, opacity: r.opacity * out })),
      ...b.arcs.map((r) => ({ ...r, id: `b${r.id}`, opacity: r.opacity * t })),
    ],
    notif: badge
      ? {
          ...badge,
          r: lerp(a.notif?.r ?? 0, b.notif?.r ?? 0, t),
          notch: lerp(a.notif?.notch ?? 0, b.notif?.notch ?? 0, t),
        }
      : null,
    dotsBehind: t < 0.5 ? a.dotsBehind : b.dotsBehind,
  }
}

function morphOffset<T>(track: Morph<T>, now: number, read: (value: T) => Point): Point {
  const end = read(track.to)
  const t = progress(track, now)

  if (t === 1) {
    return end
  }

  let x = 0
  let y = 0

  for (const [source, weight] of track.sources) {
    const point = read(source)
    x += point.x * weight
    y += point.y * weight
  }

  return { x: lerp(x, end.x, t), y: lerp(y, end.y, t) }
}

/** Evaluate every transition at `now`, before drift, blinks and projection. */
function poseAt(motion: Motion, now: number): CapturedPose & { look: Look } {
  const { run, entry } = motion
  const shape = shapeAt(motion, now)
  const face = faceAt(motion, now)
  const look = lookAt(motion, now)

  function poseOf({ state, since }: Run) {
    return posed(STATE_BY_ID.get(state)!, Math.max(0, now - since), shape, face)
  }

  function offsetOf({ state }: Run) {
    return morphOffset(motion.shape, now, (radii) =>
      morphOffset(motion.face, now, (expression) => eyeOffset(radii, state, expression, look)),
    )
  }

  const pose = poseOf(run)
  const offset = offsetOf(run)
  const t = entryProgress(motion, now)

  if (!entry || t === 1) {
    return { pose, offset, look }
  }

  const before = 'pose' in entry.from ? entry.from.pose : poseOf(entry.from)
  const start = 'pose' in entry.from ? entry.from.offset : offsetOf(entry.from)

  return {
    pose: blendPose(before, pose, t, entry.turn),
    offset: { x: lerp(start.x, offset.x, t), y: lerp(start.y, offset.y, t) },
    look,
  }
}

function entryProgress({ run }: Motion, now: number) {
  return progress({ at: run.since, duration: STATE_BY_ID.get(run.state)!.morph }, now)
}

/** Capture an unfinished blend. Outgoing effects will only fade further, so drop the invisible ones. */
function capture(motion: Motion, now: number): CapturedPose {
  const { pose, offset } = poseAt(motion, now)
  pose.arcs = pose.arcs.filter((arc) => arc.opacity > VISIBLE)
  pose.dots = pose.dots.filter((dot) => dot.opacity > VISIBLE)
  return { pose, offset }
}

/** Transition from the visible pose to another state at `now` seconds. The current state is left alone. */
function enterState(motion: Motion, state: StateId, now: number): Motion {
  const { run, entry, blinkAt } = motion

  if (state === run.state) {
    return motion
  }

  const from = entry && entryProgress(motion, now) < 1 ? capture(motion, now) : run

  // Choose the shortest arc once. Either endpoint can keep spinning through a half turn.
  const source = 'pose' in from ? from.pose.sil.rot : rotationAt(run.state, Math.max(0, now - run.since))
  const turn = TAU * Math.round((source - rotationAt(state, 0)) / TAU)
  const blinks = STATE_BY_ID.get(state)!.blinkIn && now - blinkAt >= FORCED_BLINK

  return {
    ...motion,
    run: { state, since: now },
    entry: { from, turn },
    blinkAt: blinks ? now : blinkAt,
  }
}

/** Start a state from its first pose at `now` seconds without blending from the visible pose. */
function restartState(motion: Motion, state: StateId, now: number): Motion {
  return { ...motion, run: { state, since: now }, entry: null, blinkAt: -Infinity }
}

/** Openness of a blink triggered by a state change. */
function forcedLid({ blinkAt }: Motion, now: number) {
  const t = clamp((now - blinkAt) / FORCED_BLINK)
  return t < 1 ? Math.abs(t * 2 - 1) : 1
}

/** Check whether every transition and blink has finished at `now` seconds. Idle drift never stops. */
function isSettled(motion: Motion, now: number): boolean {
  const { shape, face, look, blinkAt } = motion
  const { to } = look

  if (
    entryProgress(motion, now) < 1 ||
    [shape, face, look].some((track) => progress(track, now) < 1) ||
    now - blinkAt < FORCED_BLINK ||
    ('script' in to && now - to.since < (to.length ?? 0))
  ) {
    return false
  }

  return lookAt(motion, now).blink === 0 || liveliness(now).lid >= 1
}

export {
  SHAPE_MORPH,
  LOOK_MORPH,
  VISIBLE,
  createMotion,
  enterState,
  restartState,
  setShape,
  setExpression,
  setLook,
  lookAt,
  shapeAt,
  poseAt,
  forcedLid,
  isSettled,
}
export type { Motion, MotionOptions, LookScript }
