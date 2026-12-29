import type { ColorValue, Theme } from "../catalog/colors.js";
import type { ExpressionValue, ViewValue } from "../catalog/expressions.js";
import type { ShapeValue } from "../catalog/shapes.js";
import type { MaterialValue, MaterialError } from "../materials/custom.js";
import type { ActionDirection } from "../states/define.js";
import type { ActionValue, StateValue } from "../states/index.js";
import type { SpeechTiming } from "./speech.js";

/** State of the canvas renderer. After a context loss, recovery reports ready again. */
type RenderStatus = "ready" | "lost" | "unavailable" | "error";

/** Appearance and animation definitions with playback controls. */
interface AvatarOptions {
  /**
   * Choose a preset ID or a custom material. Switching preserves playback.
   * Plush supports brushing independently of follow.
   */
  material?: MaterialValue | undefined;
  /** Animation state. Defaults to idle. */
  state?: StateValue | undefined;
  /** Normalized voice level. Each loop previews until its first input, then omissions fade to silence. */
  level?: number | undefined;
  /** During speak, nod at the supplied audio times. */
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
  /** Suspend playback and input. Mounting paused shows the state's poster. */
  paused?: boolean | undefined;
  /** Custom material or loader failure, including recoverable fallbacks. */
  onMaterialError?: ((error: MaterialError) => void) | undefined;
  /** Called once per renderer status change, with the cause of a failure if there is one. */
  onRenderStatus?: ((status: RenderStatus, cause?: unknown) => void) | undefined;
}

/** Controls for a running avatar. */
interface AvatarHandle {
  /** The avatar owns the drawing context and pixel dimensions of this canvas. */
  readonly canvas: HTMLCanvasElement;
  /** Restart with a fresh material instance, cancel earlier gestures and preserve any pause. */
  replay(): void;
  /** Queue the latest gesture for the next frame. Hidden, paused and sleeping players ignore requests. */
  play(action: ActionValue, direction?: ActionDirection): void;
}

/** An avatar that its host can update and dispose. */
interface MountedAvatar extends AvatarHandle {
  /** Replace all options. */
  update(options: AvatarOptions): void;
  /** Shallowly merge into the latest request. Pass undefined to clear a field. */
  patch(options: AvatarOptions): void;
  /** Stop playback and release the drawing context and event listeners. */
  destroy(): void;
}

export type { RenderStatus, AvatarOptions, AvatarHandle, MountedAvatar };
