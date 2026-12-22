'use client'

import { createElement, useId, useImperativeHandle, useMemo, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react'
import { definedOptions } from '@meowsora/bloub-core/runtime'
import type { InputProps } from '@meowsora/bloub-core/runtime'
import { ASSET_URLS } from '#textures'
import { createPlushPlayer, renderPlush } from '@meowsora/bloub-plush'
import type { PlushBotRef, PlushProps } from '@meowsora/bloub-plush'
import { usePlayer } from './runtime.js'

interface PlushOptions extends PlushProps {
  /** Access the SVG element and `retry` through a `PlushBotRef`. */
  ref?: Ref<PlushBotRef>
  /** CSS class names applied to the root SVG. */
  className?: string
  /** Inline styles applied to the root SVG. */
  style?: CSSProperties
}

/** Appearance, texture loading and playback controls for a plush React avatar. */
type PlushBotProps = InputProps<PlushOptions>

/** Renders a textured character preset or a custom shape and color. */
function PlushBot(input: PlushBotProps): ReactElement {
  const props = useMemo(() => definedOptions(input), [input])
  const [player] = useState(() => createPlushPlayer(props, ASSET_URLS))
  const { element, frame } = usePlayer(props, player)
  const uid = useId()

  useImperativeHandle(props.ref, () => ({ svg: element.current!, retry: player.retry }), [player, element])

  // A parent layout effect can read the SVG before the updated player frame is rendered.
  const { size, ariaLabel = 'Animated plush Bloub avatar' } = props

  return renderPlush<ReactNode, ReactElement>(
    createElement,
    { ...frame, size, label: ariaLabel },
    uid,
    {
      ref: element,
      className: props.className,
      style: props.style,
    },
    player.handleImageError,
  )
}

export { PlushBot }
export type { PlushBotProps, PlushBotRef }
