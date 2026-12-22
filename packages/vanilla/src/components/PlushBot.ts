import type { MountOptions } from '@meowsora/bloub-core/dom'
import { uniqueId } from '@meowsora/bloub-core/dom'
import { definedOptions } from '@meowsora/bloub-core/runtime'
import type { InputProps } from '@meowsora/bloub-core/runtime'
import type { PlushBotRef } from '@meowsora/bloub-plush'
import { createPlushDom } from '@meowsora/bloub-plush/dom'
import type { PlushOptions } from '@meowsora/bloub-plush/dom'
import { ASSET_URLS } from '#textures'
import { mergeUpdates } from '../update.js'

/** Texture, animation and root SVG options for the vanilla avatar. */
type PlushBotProps = InputProps<PlushOptions>

/** A textured SVG avatar that loads images and transitions between characters. */
class PlushBot implements PlushBotRef {
  /** The SVG appended to the target. */
  readonly svg: SVGSVGElement

  /** Merge changes and keep the current avatar visible while textures load. Pass `undefined` to reset an option. */
  readonly update: (changes: PlushBotProps) => void

  /** Load the requested textures again after a failure. */
  readonly retry: PlushBotRef['retry']

  /** Stop playback, remove the SVG, release listeners and WebGL resources, and ignore late texture results. */
  readonly destroy: () => void

  constructor({ target, ...input }: PlushBotProps & MountOptions) {
    const props = definedOptions<PlushOptions>(input)
    const player = createPlushDom(props, ASSET_URLS)
    const avatar = player.mount({ target })

    this.svg = avatar.svg
    this.update = mergeUpdates<PlushOptions>(props, avatar)
    this.retry = player.retry
    this.destroy = avatar.destroy
    avatar.start()
  }

  /** Render an SVG placeholder or a preset with a public assetBase, without a DOM. */
  static renderToString(props: PlushBotProps = {}) {
    const options = definedOptions<PlushOptions>(props)
    return createPlushDom(options, ASSET_URLS, uniqueId('bloub-static')).renderToString()
  }
}

export { PlushBot }
export type { PlushBotProps, PlushBotRef }
