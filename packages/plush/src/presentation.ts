import type { PlushLook } from './appearance.js'
import type { TextureRequest, WarpCanvas } from './textures.js'
import { transitionFrame } from './transition.js'
import type { PlushTransition, TransitionFrame } from './transition.js'

/** A look with a body image that is ready to paint. */
interface TexturedBody {
  readonly look: PlushLook
  readonly url: string
  readonly crossOrigin?: 'anonymous'
}

/** A WebGL blend acquired before its transition starts. */
interface Warp {
  readonly request: TextureRequest
  readonly canvas: WarpCanvas
}

/**
 * Which body is on screen. The requested look and its textures are tracked separately, because an
 * avatar can keep showing one character while another is loading or has failed.
 */
type Presentation =
  /** Not mounted. Hosted textures or a placeholder. */
  | { readonly kind: 'static' }
  /** No usable texture yet. Draw the requested look as a flat silhouette. */
  | { readonly kind: 'flat' }
  | { readonly kind: 'textured'; readonly body: TexturedBody }
  | {
      readonly kind: 'changing'
      readonly from: TexturedBody
      readonly to: TexturedBody
      readonly effect: Exclude<PlushTransition, 'cut'>
      readonly since: number
      readonly warp?: Warp
    }

type Change = Extract<Presentation, { kind: 'changing' }>

function textured(body: TexturedBody): Presentation {
  return { kind: 'textured', body }
}

function changeFrame({ effect, since }: Change, now: number): TransitionFrame {
  return transitionFrame(effect, now - since)
}

/** The body whose eyes, face and outline are on screen. */
function visibleBody(presentation: Presentation, now: number): TexturedBody | null {
  switch (presentation.kind) {
    case 'textured':
      return presentation.body
    case 'changing':
      return changeFrame(presentation, now).switched ? presentation.to : presentation.from
    default:
      return null
  }
}

/** The body on screen once every transition has finished. */
function finalBody(presentation: Presentation): TexturedBody | null {
  return presentation.kind === 'changing'
    ? presentation.to
    : presentation.kind === 'textured'
      ? presentation.body
      : null
}

/** Stop a change on the body with the larger share of the picture. */
function interrupt(change: Change, now: number): Presentation {
  return textured(changeFrame(change, now).blend < 0.5 ? change.from : change.to)
}

export { changeFrame, finalBody, interrupt, textured, visibleBody }
export type { Change, Presentation, TexturedBody, Warp }
