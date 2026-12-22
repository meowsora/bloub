'use client'

import { createElement, useId, useImperativeHandle, useMemo, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react'
import { createPlayer, definedOptions, renderAvatar } from '@meowsora/bloub-core/runtime'
import type {
  AvatarProps,
  BlockPosition,
  BloubBotRef,
  BotLayerContext,
  InputProps,
} from '@meowsora/bloub-core/runtime'
import { usePlayer } from './runtime.js'

interface FlatExtras {
  /** Replace the body, eyes, particles and badge. Orbit paths still surround this layer. */
  layer?: (context: BotLayerContext) => ReactNode
  /** Access the SVG element, `seek` and `position` through a `BloubBotRef`. */
  ref?: Ref<BloubBotRef>
  /** CSS class names applied to the root SVG. */
  className?: string
  /** Inline styles applied to the root SVG. */
  style?: CSSProperties
}

/** Appearance, playback controls and event handlers for the React avatar. */
type BloubBotProps = InputProps<AvatarProps & FlatExtras>

/** Renders an animated SVG avatar with a flat body or a custom layer. */
function BloubBot(input: BloubBotProps): ReactElement {
  const props = useMemo(() => definedOptions<AvatarProps & FlatExtras>(input), [input])
  const [player] = useState(() => createPlayer(props))
  const { element, frame } = usePlayer(props, player)
  const uid = useId()

  useImperativeHandle(
    props.ref,
    () => ({
      svg: element.current!,
      seek: player.seek,
      position: player.position,
    }),
    [player, element],
  )

  return renderAvatar<ReactNode, ReactElement>(
    createElement,
    props,
    frame,
    uid,
    {
      ref: element,
      className: props.className,
      style: props.style,
    },
    props.layer && {
      draw: props.layer,
      hold: player.hold,
    },
  )
}

export { BloubBot }
export type { BlockPosition, BloubBotProps, BloubBotRef, BotLayerContext }
