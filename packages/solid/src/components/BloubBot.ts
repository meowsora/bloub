import { createMemo, createUniqueId, untrack } from 'solid-js'
import { definedOptions, snapshotCycle } from '@meowsora/bloub-core/runtime'
import { createFlatDom } from '@meowsora/bloub-core/dom'
import type { FlatLayer, FlatOptions } from '@meowsora/bloub-core/dom'
import type {
  AvatarProps,
  BlockPosition,
  BloubBotRef,
  BotLayerContext,
  InputProps,
} from '@meowsora/bloub-core/runtime'
import { renderSvg } from './runtime.js'

interface FlatExtras extends FlatLayer {
  /** CSS classes on the root SVG. */
  class?: string
  /** Inline CSS for the root SVG. */
  style?: string
  /** Receives the SVG and playback controls after mounting. */
  ref?: (avatar: BloubBotRef) => void
}

/** Appearance and playback options for a Solid flat avatar. */
type BloubBotProps = InputProps<AvatarProps & FlatExtras>

/** Render a reactive flat avatar with Solid 2. */
function BloubBot(props: BloubBotProps) {
  const options = createMemo<FlatOptions>(() => {
    const { class: className, cycle, ...rest } = props
    return definedOptions<FlatOptions>({ ...rest, className, cycle: snapshotCycle(cycle) })
  })

  const avatar = createFlatDom(untrack(options), 'solid-' + createUniqueId())

  return renderSvg(avatar, options, (svg) => {
    props.ref?.({ svg, seek: avatar.seek, position: avatar.position })
  })
}

export { BloubBot }
export type { BlockPosition, BloubBotProps, BloubBotRef, BotLayerContext }
