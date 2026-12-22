import type { RenderedEye } from '@meowsora/bloub-core'
import type { PlushLook, TextureStatus } from './appearance.js'
import type { PlushPad } from './catalogue.js'
import type { PadPair } from './effects.js'
import { eyeSize } from './eyes.js'

/** Texture that matches the orientation of an eye, or `null` when the eye rounds to nothing. */
function eyeTexture(look: PlushLook, pad: PlushPad, eye: RenderedEye): string | null {
  const { w, h } = eyeSize(eye)
  return w > 0 && h > 0 ? look.href(pad.images[w >= h ? 'x' : 'y']) : null
}

/** Textures without which this pose would be incomplete, including a pair that is fading out. */
function requiredEyes(
  look: PlushLook,
  pads: PadPair,
  eyes: readonly RenderedEye[],
  outgoing?: PadPair | null,
): string[] {
  return eyes
    .flatMap((eye) => [pads, outgoing].map((pair) => pair && eyeTexture(look, pair[eye.side], eye)))
    .filter((url) => typeof url === 'string')
}

/** Both orientations of both eyes. A morph can briefly need the one the pose does not use. */
function allEyes({ pads, href }: PlushLook): string[] {
  return pads.flatMap(({ images }) => [href(images.x), href(images.y)])
}

/** A pose is ready once every texture is, and has failed as soon as one has. */
function combineStatus(parts: readonly TextureStatus[]): TextureStatus {
  return parts.includes('error') ? 'error' : parts.includes('loading') ? 'loading' : 'ready'
}

export { allEyes, combineStatus, eyeTexture, requiredEyes }
