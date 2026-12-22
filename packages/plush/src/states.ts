import { EXPRESSION_BY_ID, STATE_BY_ID, TAU, clamp, easings, lerpLook } from '@meowsora/bloub-core/internal'
import type { BotExpression, Look, LookScript, StateId } from '@meowsora/bloub-core'
import type { PlushPad, PlushState } from './catalogue.js'

/** How a plush state moves the engine. Textures, dots and Zs are drawn on top. */
interface PlushMotion {
  /** Engine state that keeps the body at rest. */
  readonly engine: StateId
  /** Engine state whose entry duration this state shares. */
  readonly timing: StateId
  readonly look: Look
  /** Face that replaces the resting expression. */
  readonly face?: (base: BotExpression) => BotExpression
}

const REST_LOOK: Look = {
  yaw: 0,
  pitch: 0,
  mix: 0,
  spin: 0,
  wander: 0.4,
}

const THINK_LOOK: Look = {
  yaw: 18,
  pitch: 22,
  mix: 1,
  spin: 0,
  wander: 0.4,
}

const ASLEEP_LOOK: Look = {
  yaw: 0,
  pitch: 0,
  mix: 0,
  spin: 0,
  wander: 0.15,
  blink: 0,
}

const sleepy = EXPRESSION_BY_ID.get('sleepy')!

const CLOSED_LID = {
  w: 0.3,
  h: STATE_BY_ID.get('wink')!.pose(0).eyes[1]!.h,
  open: 1,
  tilt: 0,
}

const ASLEEP_FACE: BotExpression = {
  id: 'plush-asleep',
  gaze: sleepy.gaze,
  split: sleepy.split,
  eyes: [{ ...CLOSED_LID }, { ...CLOSED_LID }],
}

const sad = EXPRESSION_BY_ID.get('sad')!

const FAILED_ASPECT = 1.8

const ROUND_RANGE = [0.6, 1.7] as const

function openEye(face: BotExpression): 0 | 1 {
  return face.eyes[1].w * face.eyes[1].h > face.eyes[0].w * face.eyes[0].h ? 1 : 0
}

const failureFaces = new WeakMap<BotExpression, BotExpression>()

// Reuse the larger eye on both sides to avoid stretching an asymmetric face.
function failedFace(base: BotExpression): BotExpression {
  let face = failureFaces.get(base)

  if (!face) {
    const { w, h: h0 } = base.eyes[openEye(base)]
    const h = w / h0 > ROUND_RANGE[0] && w / h0 < ROUND_RANGE[1] ? w / FAILED_ASPECT : h0

    function activeEye(i: 0 | 1) {
      return {
        ...sad.eyes[i],
        w,
        h,
        open: 1,
      }
    }

    face = {
      id: `${base.id}-failed`,
      gaze: { ...sad.gaze },
      split: base.split,
      eyes: [activeEye(0), activeEye(1)],
    }

    failureFaces.set(base, face)
  }

  return face
}

const eyePads = new WeakMap<readonly [PlushPad, PlushPad], readonly [PlushPad, PlushPad]>()

function failedPads(
  pads: readonly [PlushPad, PlushPad],
  base: BotExpression,
): readonly [PlushPad, PlushPad] {
  let out = eyePads.get(pads)

  if (!out) {
    const p = pads[openEye(base)]

    out = [
      { ...p, dx: pads[0].dx, dy: pads[0].dy },
      { ...p, dx: pads[1].dx, dy: pads[1].dy },
    ]

    eyePads.set(pads, out)
  }

  return out
}

const SHAKE_YAW = 12

const SHAKE = 0.8

function shake(t: number): number {
  return t <= 0 || t >= SHAKE
    ? 0
    : SHAKE_YAW * Math.sin((2 * TAU * t) / SHAKE) * Math.sin((Math.PI * t) / SHAKE)
}

function gesture(state: StateId): PlushMotion {
  return { engine: state, timing: state, look: REST_LOOK }
}

const PLUSH_MOTIONS: Readonly<Record<PlushState, PlushMotion>> = {
  idle: gesture('idle'),
  wink: gesture('wink'),
  wide: gesture('wide'),
  notify: gesture('notify'),
  thinking: { engine: 'idle', timing: 'thinking', look: THINK_LOOK },
  asleep: { engine: 'idle', timing: 'sleep', look: ASLEEP_LOOK, face: () => ASLEEP_FACE },
  failed: { engine: 'idle', timing: 'idle', look: REST_LOOK, face: failedFace },
}

/** Time in seconds to blend into a plush state. */
function entryTime(state: PlushState): number {
  return STATE_BY_ID.get(PLUSH_MOTIONS[state].timing)!.morph
}

/** Shake the head from side to side while the gaze settles. */
function shakeHead(from: Look, since: number): LookScript {
  const { look } = PLUSH_MOTIONS.failed

  return {
    since,
    length: SHAKE,
    script(t) {
      const settling = lerpLook(from, look, easings.easeOutQuint(clamp(t / entryTime('failed'))))
      return { ...settling, spin: settling.spin + shake(t) }
    },
  }
}

export {
  PLUSH_MOTIONS,
  REST_LOOK,
  ASLEEP_LOOK,
  ASLEEP_FACE,
  FAILED_ASPECT,
  SHAKE,
  SHAKE_YAW,
  entryTime,
  failedPads,
  openEye,
  shake,
  shakeHead,
}
