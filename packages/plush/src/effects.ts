import {
  DOT_PEAK,
  DOT_R,
  DOT_X,
  SHAPE_MORPH,
  TAU,
  clamp,
  dotPulse,
  easings,
  lerp,
} from '@meowsora/bloub-core/internal'
import type { PlushPad, PlushState } from './catalogue.js'
import { entryTime } from './states.js'

type PadPair = readonly [PlushPad, PlushPad]

/** Crossfade from another pair of eye textures. */
interface PadFade {
  from: PadPair | null
  at: number
  start: number
}

/** Visibility of a repeating decoration and the phase of its loop. */
interface DotsTrack {
  phase: number
  at: number
  from: number
  on: boolean
  exit: number
}

/** Decorations of a plush state. They fade independently of the engine. */
interface Effects {
  readonly dots: DotsTrack
  readonly zs: DotsTrack
  readonly pads: PadFade
}

interface PlushDot {
  x: number
  y: number
  r: number
  opacity: number
}

interface PlushZ {
  x: number
  y: number
  size: number
  opacity: number
}

const NO_PAD_FADE: PadFade = {
  from: null,
  at: -Infinity,
  start: 1,
}

function padFadeLevel(fade: PadFade, t: number): number {
  return fade.from
    ? fade.start + (1 - fade.start) * easings.easeOutQuint(clamp((t - fade.at) / SHAPE_MORPH))
    : 1
}

function padFadeToggle(fade: PadFade, from: PadPair, t: number): PadFade {
  return {
    from,
    at: t,
    start: 1 - padFadeLevel(fade, t),
  }
}

const THINK_X = 0.62
const THINK_Y = -1.3
const THINK_SCALE = 0.6

const EMERGE = 0.3

const NO_DOTS: DotsTrack = {
  phase: 0,
  at: -Infinity,
  from: 0,
  on: false,
  exit: 1,
}

function dotsVisibility(track: DotsTrack, t: number): number {
  const k = t - track.at

  if (track.on) {
    return track.from + (1 - track.from) * easings.easeOutCubic(clamp(k / EMERGE))
  }

  return track.from * (1 - easings.easeOutQuint(clamp(k / track.exit)))
}

// Keep pulse phase and visibility continuous when a fade reverses.
function dotsToggle(track: DotsTrack, on: boolean, t: number, next: PlushState): DotsTrack {
  if (on === track.on) {
    return track
  }

  const from = dotsVisibility(track, t)

  return {
    phase: on && from < 1e-3 ? t : track.phase,
    at: t,
    from,
    on,
    exit: entryTime(next),
  }
}

function thinkingDots(track: DotsTrack, t: number): PlushDot[] {
  const v = dotsVisibility(track, t)

  if (v < 1e-3) {
    return []
  }

  return DOT_X.map((x, i) => {
    const k = dotPulse(t - track.phase, i)

    return {
      x: THINK_X + x * THINK_SCALE,
      y: THINK_Y,
      r: DOT_R * THINK_SCALE * (1 + (DOT_PEAK - 1) * k) * (0.5 + 0.5 * v),
      opacity: v * (0.55 + 0.45 * k),
    }
  })
}

const Z_LIFE = 3
const Z_COUNT = 3

const Z_FROM = { x: 0.55, y: -0.74 }
const Z_TO = { x: 1.25, y: -1.38 }

const Z_SIZE = [0.1, 0.2] as const

function sleepZs(track: DotsTrack, t: number): PlushZ[] {
  const v = dotsVisibility(track, t)

  if (v < 1e-3) {
    return []
  }

  const out: PlushZ[] = []

  for (let i = 0; i < Z_COUNT; i++) {
    const u = ((((t - track.phase) / Z_LIFE - i / Z_COUNT) % 1) + 1) % 1

    const alpha = clamp(u / 0.15) * clamp((1 - u) / 0.45)

    if (alpha * v < 1e-3) {
      continue
    }

    out.push({
      x: lerp(Z_FROM.x, Z_TO.x, u) + Math.sin(u * TAU) * 0.04,
      y: lerp(Z_FROM.y, Z_TO.y, u),
      size: lerp(Z_SIZE[0], Z_SIZE[1], u),
      opacity: alpha * v,
    })
  }

  return out
}

function shown(on: boolean): DotsTrack {
  return on ? { ...NO_DOTS, from: 1, on } : NO_DOTS
}

/** Effects of a state that has already settled. */
function settledEffects(state: PlushState): Effects {
  return { dots: shown(state === 'thinking'), zs: shown(state === 'asleep'), pads: NO_PAD_FADE }
}

function effectsSettled({ dots, zs, pads }: Effects, t: number): boolean {
  return (
    [dots, zs].every(({ at, on, exit }) => t - at >= (on ? EMERGE : exit)) && padFadeLevel(pads, t) === 1
  )
}

export {
  NO_DOTS,
  NO_PAD_FADE,
  Z_LIFE,
  dotsToggle,
  dotsVisibility,
  effectsSettled,
  padFadeLevel,
  padFadeToggle,
  settledEffects,
  sleepZs,
  thinkingDots,
}
export type { DotsTrack, Effects, PadFade, PadPair, PlushZ }
