import { blinkScale, clamp, r4 } from '@meowsora/bloub-core/internal'
import type { RenderedEye } from '@meowsora/bloub-core'

interface LidMask {
  s: number
  bands: {
    w: number
    h: number
    r: number
    alpha: number
  }[]
}

function faceGrowth(
  eyes: readonly { m: readonly number[]; w: number; h: number }[],
  scale: number,
): { x: number; y: number }[] {
  const zero = eyes.map(() => ({ x: 0, y: 0 }))

  if (scale === 1 || !eyes.length) {
    return zero
  }

  let fx = 0
  let fy = 0

  for (const { m } of eyes) {
    fx += (m[4] ?? 0) / eyes.length
    fy += (m[5] ?? 0) / eyes.length
  }

  const d = Math.hypot(fx, fy)

  if (d < 1e-6) {
    return zero
  }

  const ux = fx / d
  const uy = fy / d

  let edge = -Infinity

  for (const { m, w, h } of eyes) {
    const [a = 1, b = 0, c = 0, dd = 1, e = 0, f = 0] = m

    const extent = Math.hypot((w / 2) * (a * ux + b * uy), (h / 2) * (c * ux + dd * uy))
    edge = Math.max(edge, e * ux + f * uy + extent)
  }

  const ax = fx + (edge - d) * ux
  const ay = fy + (edge - d) * uy

  return eyes.map(({ m }) => ({
    x: (scale - 1) * ((m[4] ?? 0) - ax),
    y: (scale - 1) * ((m[5] ?? 0) - ay),
  }))
}

const LID_FRINGE = 30 / 205

const LID_SOFT = 0.1

const LID_BANDS = 4

const LID_MARGIN = 8

const CLOSED_SCALE = blinkScale(0)

/** Resting capsule of a partly closed expression such as `sleepy`. The texture is never squashed. */
function restCapsule([a, b, c, d]: RenderedEye['axes'], rest: number, w: number, h: number) {
  if (rest >= 1) {
    return { w, h }
  }

  return {
    w: (w * Math.hypot(a, b * rest)) / Math.hypot(a, b),
    h: (h * Math.hypot(c, d * rest)) / Math.hypot(c, d),
  }
}

// Slice orientation must match the rounded capsule actually painted by the layer.
function eyeSize({ axes, rest, w, h }: RenderedEye) {
  const capsule = restCapsule(axes, rest, w, h)
  return { w: r4(capsule.w), h: r4(capsule.h) }
}

function lidMask(
  open: number,
  rest: number,
  capsule: { x: number; y: number },
  image: { x: number; y: number },
): LidMask | null {
  if (open >= rest) {
    return null
  }

  const l = clamp((open - CLOSED_SCALE) / (rest - CLOSED_SCALE))
  const r = Math.min(capsule.x, capsule.y)

  const fringe = LID_FRINGE * 2 * r
  const full = Math.max(fringe, Math.hypot(image.x - capsule.x + r, image.y - capsule.y + r) - r)
  const margin = fringe + l ** LID_MARGIN * (full - fringe)
  const soft = LID_SOFT * 2 * r
  const bands = []

  for (let j = LID_BANDS - 1; j >= 0; j--) {
    const o = margin + (soft * j) / LID_BANDS

    bands.push({
      w: capsule.x + o,
      h: capsule.y + o,
      r: r + o,
      alpha: 1 / (j + 1),
    })
  }

  return { s: l, bands }
}

export { LID_BANDS, LID_FRINGE, LID_SOFT, eyeSize, faceGrowth, lidMask, restCapsule }
