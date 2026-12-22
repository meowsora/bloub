import { capsulePath, closedPath, radiusAtAngle, toPoints } from './contour.js'
import type { Point, Silhouette } from './contour.js'
import { arcRender } from './decor.js'
import type { ArcRender, DotRender } from './decor.js'
import { eyeVisibility, projectEyes } from './eyeFit.js'
import { blinkScale, liveliness } from './face.js'
import { BODY_RADIUS } from './geometry.js'
import { clamp, lerp, r2, r4 } from './math.js'
import { VISIBLE, forcedLid, poseAt } from './motion.js'
import type { Motion } from './motion.js'

/** An eye projected onto the visible side of the avatar. */
interface RenderedEye {
  /** Original eye index, including when the other eye is hidden. */
  readonly side: 0 | 1
  /** Full-precision horizontal center. */
  readonly x: number
  /** Full-precision vertical center. */
  readonly y: number
  /**
   * Full-precision directions of the eye's width and height as `[a, b, c, d]` of an SVG matrix.
   * Blinks are left out. Multiply `b` and `d` by `open` to close the eye vertically.
   */
  readonly axes: readonly [number, number, number, number]
  /** SVG path data for the eye before projection. */
  d: string
  /** SVG transform that positions, rotates and scales the eye, including the current blink. */
  matrix: string
  /** Opacity after fading the eye near the silhouette edge. */
  alpha: number
  /** Untransformed width in SVG units. */
  w: number
  /** Untransformed height in SVG units. */
  h: number
  /** Vertical scale including the current blink. */
  open: number
  /** Vertical scale of the expression before blinking. */
  rest: number
}

/** Drawing instructions for one sample of the animation. Positions and sizes use SVG units. */
interface BotFrame {
  /** SVG path data for the body outline, computed on first access. */
  readonly bodyPath: string
  /** Opacity of the body from 0 to 1. */
  bodyAlpha: number
  /** Visible eyes in drawing order. Eyes facing away from the viewer are omitted. */
  eyes: RenderedEye[]
  /** Visible particles, including any custom paths and color overrides. */
  dots: DotRender[]
  /** Draw particles before the body when true. */
  dotsBehind: boolean
  /** Orbit paths split into back and front segments for layering around the body. */
  arcs: ArcRender[]
  /** Center and radius of the notification badge, or `null` when absent. */
  notif: { x: number; y: number; r: number } | null
  /** Center and radius of the circular cutout around the badge, or `null` when absent. */
  notch: { x: number; y: number; r: number } | null
}

const EYE_SIDES = [0, 1] as const

// Tracing is synchronous, so every frame can share one buffer.
const outline: Point[] = []

/**
 * Draw a motion at `now` seconds. The resting radius defaults to 100 output units.
 * Sampling has no side effects, so frames can be drawn in any order.
 */
function sampleMotion(motion: Motion, now: number, radius: number = BODY_RADIUS): BotFrame {
  const R = radius
  const { pose, offset, look } = poseAt(motion, now)
  const alive = pose.eyeAlpha > VISIBLE

  const life = liveliness(now, {
    wander: alive ? look.wander : 0,
    blink: alive,
  })

  const gaze = {
    yaw: lerp(pose.gaze.yaw, look.yaw, look.mix) + life.dYaw - look.spin,
    pitch: lerp(pose.gaze.pitch, look.pitch, look.mix) + life.dPitch,
    roll: pose.gaze.roll + life.dRoll,
  }

  const closed = Math.min(life.lid, forcedLid(motion, now))
  const lid = look.blink === undefined || look.blink === 1 ? closed : 1 - (1 - closed) * clamp(look.blink)

  const offX = pose.offX + life.driftX
  const offY = pose.offY + life.driftY

  const silhouette: Silhouette = {
    ...pose.sil,
    cx: pose.sil.cx + offX,
    cy: pose.sil.cy + offY,
    sy: pose.sil.sy * life.breath,
    radii: pose.sil.radii.slice(),
  }

  let contour: string | undefined
  const eyes: RenderedEye[] = []

  if (alive) {
    const poses = projectEyes({ gaze, eyes: pose.eyes, split: pose.split }, pose.sil, R)

    for (const i of EYE_SIDES) {
      const e = poses[i]
      const visibility = eyeVisibility(e.depth)

      if (!visibility) {
        continue
      }

      const cfg = pose.eyes[i]
      const k = blinkScale(Math.min(lid, cfg.open))

      const x = e.x + (offX + offset.x) * R
      const y = e.y + (offY + offset.y) * R

      eyes.push({
        side: i,
        x,
        y,
        axes: [e.a, e.b, e.c, e.d],
        d: capsulePath(cfg.w * R, cfg.h * R),
        w: cfg.w * R,
        h: cfg.h * R,
        matrix: `matrix(${r4(e.a)},${r4(e.b * k)},${r4(e.c)},${r4(e.d * k)},${r2(x)},${r2(y)})`,
        open: k,
        rest: blinkScale(cfg.open),
        alpha: pose.eyeAlpha * visibility,
      })
    }
  }

  const dots = pose.dots
    .filter((p) => p.opacity > VISIBLE && p.r > 0.0005)
    .map((p) => ({
      ...p,
      x: (p.x + offX) * R,
      y: (p.y + offY) * R,
      r: p.r * R,
    }))

  function badge() {
    const { notif, sil } = pose

    if (!notif) {
      return { notif: null, notch: null }
    }

    const fit = radiusAtAngle(sil.radii, Math.atan2(notif.y, notif.x) - sil.rot)
    const x = (notif.x * fit + offX) * R
    const y = (notif.y * fit + offY) * R
    return { notif: { x, y, r: notif.r * R }, notch: { x, y, r: notif.notch * R } }
  }

  return {
    get bodyPath() {
      return (contour ??= closedPath(toPoints(silhouette, R, outline)))
    },
    bodyAlpha: pose.bodyAlpha,
    eyes,
    dots,
    dotsBehind: pose.dotsBehind,
    arcs: pose.arcs
      .filter((a) => a.opacity > VISIBLE)
      .map((a) => arcRender(a.seed, a.t, R, a.id, a.opacity)),
    ...badge(),
  }
}

export { sampleMotion }
export type { RenderedEye, BotFrame }
