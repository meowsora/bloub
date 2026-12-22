import type { BotFrame } from '../engine/sample.js'
import type { GazeScript } from '../engine/gaze.js'
import type { BotExpression, ExpressionId } from '../engine/expressions.js'
import type { ShapeId } from '../engine/shapes.js'
import type { Block } from '../engine/cycles.js'
import type { StateId } from '../engine/states.js'
import type { PlaybackOptions } from './options.js'

/** A root SVG taken over by a player. Register `dispose` before calling `start`. */
interface Mounting {
  /** Connect the player to the browser. This can call app code, which may dispose of the avatar. */
  start(): void
  /** Disconnect every listener and stop callbacks. Safe to call at any time and more than once. */
  dispose(): void
}

/** Common playback lifecycle used by both flat and textured avatars. */
interface Player<Props, Frame> {
  /** The latest frame. It stays the same object until something visible changes. */
  frame(): Frame
  subscribe(notify: () => void): () => void
  /** Apply a complete set of props. */
  update(props: Props): void
  bind(element: SVGSVGElement): Mounting
}

/** One sample of a flat avatar and the times it was drawn at. */
interface AvatarFrame {
  readonly pose: BotFrame
  /** Displayed time in seconds. This is `frozenAt` for a still frame. */
  readonly time: number
  /** Live playback clock in seconds. */
  readonly clock: number
}

/** A position within a cycle. */
interface BlockPosition {
  /** Zero-based block index. */
  index: number
  /** Seconds since the block started, up to its duration. */
  offset: number
  /** State displayed by the block. */
  state: StateId
}

/** Imperative controls available through the `BloubBot` ref. `seek` has no effect after unmount. */
interface BloubBotRef {
  /** The mounted root SVG element. */
  readonly svg: SVGSVGElement

  /**
   * Select a cycle block for playback. While frozen, this only changes where playback resumes.
   *
   * @param index - Zero-based block index.
   * @param offset - Elapsed seconds within the block. Defaults to zero.
   */
  seek(index: number, offset?: number): void

  /** Read the playback position, or `null` when the avatar is not playing a cycle. */
  position(): BlockPosition | null
}

/** Frame data and timing controls for a custom SVG layer. */
interface BotLayerContext {
  /** Read the frame for the current render. */
  frame: () => BotFrame
  /** Read the displayed time in seconds. This is `frozenAt` for a still frame. */
  time: () => number
  /** Read the live playback clock in seconds. Freezing the avatar stops it. */
  clock: () => number
  /**
   * Delay pausing by this many seconds of playback time so a layer can finish its transition.
   * Zero and negative values have no effect, so a layer can pass its remaining time on every draw.
   */
  hold: (seconds: number) => void
  /** Read the resolved body color as a six-digit hex string. */
  ink: () => string
  /** Instance ID for namespacing SVG masks, gradients and filters. */
  uid: string
}

/** Appearance, playback controls and event handlers for `BloubBot`. */
interface AvatarOptions extends PlaybackOptions {
  /** Width and height of the SVG in CSS pixels. Defaults to 320. */
  size?: number
  /** Resting body shape for states that use the base body. Defaults to `circle`. */
  shape?: ShapeId
  /** Body color as a palette name or `#RRGGBB`. Defaults to `ink`. */
  color?: string
  /** Preset ID or custom face for `idle` and `swirl`. Defaults to `neutral`. */
  expression?: ExpressionId | BotExpression
  /** CSS color behind the eye cutouts and distant particles. Defaults to `#f9f9f9`. */
  paper?: string
  /** Accessible name for the SVG. Defaults to "Animated Bloub avatar". */
  ariaLabel?: string
  /** Track a non-touch pointer in `idle` and `swirl`. Enabling this takes priority over `gaze`. */
  follow?: boolean
  /**
   * Compute a look from seconds since the script started. The function should only return a look.
   * Replacing it continues at the same time. Change `gazeKey` to start over or pass `null` to clear it.
   */
  gaze?: GazeScript | null
  /** Restart `gaze` from zero when this value changes. */
  gazeKey?: string | number
  /** Animation to display on its own. Takes priority over `cycle` and defaults to `idle`. */
  state?: StateId
  /** Ordered playback blocks. An empty cycle displays `idle`. */
  cycle?: readonly Block[]
  /** Advance through `cycle` on repeat. Defaults to `false`, which keeps animating the current block. */
  playing?: boolean
  /** Reports every block entered by playback, a seek or an edited cycle. Not called on mount. */
  onBlockChange?: (position: BlockPosition) => void
}

/** Choose between one animation and a cycle. */
type PlaybackChoice = { state?: undefined } | { cycle?: undefined }

/** Appearance and playback of `BloubBot`. Pass either `state` or `cycle`. */
type AvatarProps = AvatarOptions & PlaybackChoice

export type {
  AvatarFrame,
  AvatarOptions,
  AvatarProps,
  BlockPosition,
  BloubBotRef,
  BotLayerContext,
  Mounting,
  PlaybackChoice,
  Player,
}
