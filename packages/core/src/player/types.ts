import type { SpeechTiming } from "../animation/speech.js";
import type { ColorValue, Theme } from "../catalog/colors.js";
import type { ExpressionValue, ViewValue } from "../catalog/expressions.js";
import type { ShapeValue } from "../catalog/shapes.js";
import type { MaterialValue, MaterialError } from "../materials/material.js";
import type { ActionDirection } from "../motion/clip.js";
import type { ActionValue, StateValue } from "../motion/registry.js";

/** State of the canvas renderer. After a context loss, recovery reports ready again. */
type RenderStatus = "ready" | "lost" | "unavailable" | "error";

/** Appearance and animation definitions with playback controls. */
interface AvatarOptions {
  /** An imported material or the result of defineMaterial(). Switching preserves playback. */
  material: MaterialValue;
  /** Animation state. Defaults to idle. */
  state?: StateValue | undefined;
  /** Normalized voice level. Each loop previews until its first input, then omissions fade to silence. */
  level?: number | undefined;
  /** Accent the supplied audio times. Used by speak and custom states with a voice accent. */
  speech?: SpeechTiming | undefined;
  /** Square CSS size in pixels. Defaults to 320. */
  size?: number | undefined;
  /** Resting body. Defaults to circle. */
  shape?: ShapeValue | undefined;
  /** Resting face. Defaults to natural. */
  expression?: ExpressionValue | undefined;
  /** Resting gaze. Auto follows the expression. */
  view?: ViewValue | undefined;
  /** Palette variant. Defaults to light. */
  theme?: Theme | undefined;
  /** Base swatch for the body, sticker print, or matrix lights. Defaults to the shape's color. */
  color?: ColorValue | undefined;
  /** In supported behaviors, follow a mouse or pen over this canvas and ease back on exit. */
  follow?: boolean | undefined;
  /** Average limit on redraws per second during playback. Omit to draw every display frame. */
  maxFps?: number | undefined;
  /** Suspend playback and input. Mounting paused shows the state's poster. */
  paused?: boolean | undefined;
  /** Rendering or cleanup failure for a material. */
  onMaterialError?: ((error: MaterialError) => void) | undefined;
  /** Called once per renderer status change, with the cause of a failure if there is one. */
  onRenderStatus?: ((status: RenderStatus, cause?: unknown) => void) | undefined;
}

/** Controls for a running avatar. */
interface AvatarHandle {
  /** The avatar owns the drawing context and pixel dimensions of this canvas. */
  readonly canvas: HTMLCanvasElement;
  /** Restart with a fresh material instance, cancel earlier actions and preserve any pause. */
  replay(): void;
  /** Queue the latest action for the next frame. Hidden, paused and sleeping players ignore requests. */
  play(action: ActionValue, direction?: ActionDirection): void;
}

/** An avatar that its host can update and dispose. */
interface MountedAvatar extends AvatarHandle {
  /** Replace all options. */
  update(options: AvatarOptions): void;
  /** Stop playback and release the drawing context and event listeners. */
  destroy(): void;
}

export type { RenderStatus, AvatarOptions, AvatarHandle, MountedAvatar };
