import type { Component } from 'svelte'
import type { AvatarProps, BloubBotRef, InputProps } from '@meowsora/bloub-core/runtime'
import type { FlatLayer } from '@meowsora/bloub-core/dom'
import type { PlushBotRef, PlushProps } from '@meowsora/bloub-plush'

interface RootStyle {
  /** CSS classes applied to the root SVG. */
  class?: string
  /** Inline CSS for the root SVG. */
  style?: string
}

/** Appearance, playback and callbacks for the Svelte flat avatar. */
type BloubBotProps = InputProps<AvatarProps & FlatLayer & RootStyle>

/** Textures, transitions and callbacks for the Svelte plush avatar. */
type PlushBotProps = InputProps<PlushProps & RootStyle>

/** Component signature including the controls exposed by bind:this. */
type FlatComponent = Component<BloubBotProps, BloubBotRef, ''>

/** Component signature including the controls exposed by bind:this. */
type PlushComponent = Component<PlushBotProps, PlushBotRef, ''>

export type { BloubBotProps, PlushBotProps, FlatComponent, PlushComponent }
