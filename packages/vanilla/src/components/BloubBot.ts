import { createFlatDom, uniqueId } from '@meowsora/bloub-core/dom'
import type { Appearance, FlatOptions, MountOptions } from '@meowsora/bloub-core/dom'
import { definedOptions } from '@meowsora/bloub-core/runtime'
import type {
  AvatarProps,
  BlockPosition,
  BloubBotRef,
  BotLayerContext,
  InputProps,
  PlaybackChoice,
} from '@meowsora/bloub-core/runtime'
import { mergeUpdates } from '../update.js'

/** Appearance, playback and event handlers for the flat avatar. */
type BloubBotProps = InputProps<FlatOptions & PlaybackChoice>

/** A flat SVG avatar with a playback clock and optional pointer tracking. */
class BloubBot implements BloubBotRef {
  /** The SVG appended to the target. */
  readonly svg: SVGSVGElement

  /**
   * Merge changes without restarting the clock. Pass `undefined` to reset an option.
   * Passing a `cycle` clears an earlier `state`, which would otherwise take priority.
   */
  readonly update: (changes: BloubBotProps) => void

  /** Release subscriptions, event handlers and the mounted SVG. */
  readonly destroy: () => void

  /** Select a cycle block and an optional offset in seconds. */
  readonly seek: BloubBotRef['seek']

  /** Read the playback position, or `null` without a cycle. */
  readonly position: BloubBotRef['position']

  constructor({ target, ...input }: BloubBotProps & MountOptions) {
    const props = definedOptions<FlatOptions>(input)
    const player = createFlatDom(props)
    const avatar = player.mount({ target })
    const merge = mergeUpdates<FlatOptions>(props, avatar)

    this.svg = avatar.svg
    this.update = (changes) => merge(changes.cycle ? { state: undefined, ...changes } : changes)
    this.destroy = avatar.destroy
    this.seek = player.seek
    this.position = player.position
    avatar.start()
  }

  /** Return inline SVG without mounting a player or accessing the DOM. */
  static renderToString(props: InputProps<AvatarProps & Appearance> = {}) {
    return createFlatDom(definedOptions<FlatOptions>(props), uniqueId('bloub-static')).renderToString()
  }
}

export { BloubBot }
export type { BlockPosition, BloubBotProps, BloubBotRef, BotLayerContext }
