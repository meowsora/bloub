import { NOTIF_BLUE } from '@meowsora/bloub-core/internal'
import { BODY_RADIUS, HALF_VIEWBOX } from '@meowsora/bloub-core'
import type { BotFrame, RenderedEye } from '@meowsora/bloub-core'
import type { AvatarFrame } from '@meowsora/bloub-core/runtime'
import type { PlushLook } from './appearance.js'
import { BALL } from './catalogue.js'
import type { PlushPad } from './catalogue.js'
import { dotsVisibility, padFadeLevel, sleepZs, thinkingDots } from './effects.js'
import type { Effects, PadPair, PlushZ } from './effects.js'
import { faceGrowth } from './eyes.js'
import type { TexturedBody } from './presentation.js'
import { eyeTexture } from './requirements.js'
import { tintRequest } from './textures.js'
import type { WarpCanvas } from './textures.js'
import type { TransitionFrame } from './transition.js'

/** An eye with its textures and placement resolved for one frame. */
interface EyeSprite {
  eye: RenderedEye
  pad: PlushPad
  texture: string
  /** Texture that is still fading out. */
  outgoing: { pad: PlushPad; texture: string } | null
  /** Opacity of `pad` over the outgoing texture. */
  fade: number
  /** Progress from open eyes at 0 to a closed seam at 1. */
  sleep: number
  scale: number
  dx: number
  dy: number
  /** Size of a CSS pixel in the eye's own units. */
  pixel: number
}

type BodyImage = Pick<TexturedBody, 'url' | 'crossOrigin'>

type BodySprite =
  | { kind: 'image'; image: BodyImage }
  | { kind: 'dissolve'; before: BodyImage; after: BodyImage; blend: number }
  | { kind: 'warp'; canvas: WarpCanvas; blend: number }

interface BallSprite {
  /** Tinted texture. A plain circle stands in until it is ready. */
  image: string | undefined
  fill: string
  x: number
  y: number
  r: number
  opacity?: number
}

/** A complete plush avatar at one instant. Drawing it needs no clock and starts no loads. */
interface TexturedScene {
  kind: 'textured'
  eyes: EyeSprite[]
  body: BodySprite
  opacity: number
  sx: number
  sy: number
  dots: BallSprite[]
  zs: PlushZ[]
  badge: BallSprite | null
  ink: string
  /** Replaces the whole layer when the visible body changes. */
  key: string | undefined
  /** Vector pose shown by static SVG until its hosted textures have loaded. */
  underlay: { bodyPath: string; eyes: readonly RenderedEye[]; url: string } | null
}

type PlushScene =
  /** A placeholder without any artwork. */
  | { kind: 'empty' }
  /** The flat avatar stands in for missing textures. */
  | { kind: 'flat'; ink: string; pose: AvatarFrame }
  | TexturedScene

/** A sampled pose and everything drawn for that same instant. */
interface PlushFrame {
  size: number | undefined
  label: string
  pose: AvatarFrame
  scene: PlushScene
}

interface SceneOptions {
  look: PlushLook
  body: BodySprite
  step: TransitionFrame
  pads: PadPair
  effects: Effects
  time: number
  eyeScale: number
  /** Rendered side in CSS pixels. */
  size: number
  /** Body URL when static SVG has to wait for its own textures. */
  hosted: string | null
  read(request: ReturnType<typeof tintRequest>): string | undefined
}

/** Tinted balls for the thinking dots and the notification badge. */
function ballRequests(look: PlushLook) {
  const source = look.href(BALL)
  return { dot: tintRequest(source, look.ink, 'ball'), badge: tintRequest(source, NOTIF_BLUE, 'ball') }
}

function eyeSprites(frame: BotFrame, options: SceneOptions): EyeSprite[] {
  const { look, pads, effects, time, eyeScale, size } = options
  const fade = padFadeLevel(effects.pads, time)
  const sleep = dotsVisibility(effects.zs, time)
  const pixel = (2 * HALF_VIEWBOX) / (size * eyeScale)

  const recoil = faceGrowth(
    frame.eyes.map((eye) => {
      const { dx, dy } = pads[eye.side]
      const [a, b, c, d] = eye.axes
      const m = [a, b * eye.open, c, d * eye.open, eye.x + dx * BODY_RADIUS, eye.y + dy * BODY_RADIUS]
      return { m, w: eye.w, h: eye.h }
    }),
    eyeScale,
  )

  return frame.eyes.flatMap((eye, i) => {
    const pad = pads[eye.side]
    const texture = eyeTexture(look, pad, eye)
    const previous = fade < 1 ? effects.pads.from?.[eye.side] : undefined
    const { x: dx, y: dy } = recoil[i]!

    if (texture === null) {
      return []
    }

    return {
      eye,
      pad,
      texture,
      outgoing:
        previous && previous.file !== pad.file
          ? { pad: previous, texture: eyeTexture(look, previous, eye)! }
          : null,
      fade,
      sleep,
      scale: eyeScale,
      dx,
      dy,
      pixel,
    }
  })
}

/** Resolve everything drawn for one pose. Only body transitions move the texture. */
function composeScene(pose: BotFrame, options: SceneOptions): TexturedScene {
  const { look, body, step, effects, time, hosted, read } = options
  const requests = ballRequests(look)

  const dots: BallSprite[] = thinkingDots(effects.dots, time).map(({ x, y, r, opacity }) => ({
    image: read(requests.dot),
    fill: look.ink,
    x: x * BODY_RADIUS,
    y: y * BODY_RADIUS,
    r: r * BODY_RADIUS,
    opacity,
  }))

  return {
    kind: 'textured',
    eyes: eyeSprites(pose, options),
    body,
    opacity: pose.bodyAlpha,
    sx: step.sx,
    sy: step.sy,
    dots,
    zs: sleepZs(effects.zs, time),
    badge: pose.notif && { image: read(requests.badge), fill: NOTIF_BLUE, ...pose.notif },
    ink: look.ink,
    key: hosted === null ? look.key : undefined,
    underlay: hosted === null ? null : { bodyPath: pose.bodyPath, eyes: pose.eyes, url: hosted },
  }
}

export { ballRequests, composeScene }
export type { BallSprite, BodyImage, BodySprite, EyeSprite, PlushFrame, PlushScene, TexturedScene }
