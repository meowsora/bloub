import { resolveColor } from "../catalog/colors.js";
import { DEFAULT_EXPRESSION, resolveExpression, resolveGaze } from "../catalog/expressions.js";
import { DEFAULT_SHAPE, resolveShape } from "../catalog/shapes.js";
import type { AvatarColors } from "../drawing.js";
import type { HeadGaze, ResolvedFace } from "../geometry/face.js";
import type { StateClip } from "../states/define.js";
import { DEFAULT_STATE, resolveState } from "../states/index.js";
import type { StateValue } from "../states/index.js";
import { checkNumber } from "../validation.js";
import { resolveSpeech } from "./speech.js";
import type { SpeechTiming } from "./speech.js";
import type { AvatarOptions } from "./types.js";

/** Default canvas side in CSS pixels. */
const DEFAULT_SIZE = 320;

/** Keep the inputs by reference, even when a framework reuses its props object. */
interface Scene extends Pick<
  AvatarOptions,
  "expression" | "view" | "color" | "theme" | "material"
> {
  readonly targetState: StateValue;
  readonly sourceShape: AvatarOptions["shape"];
  readonly size: number;
  readonly state: StateClip;
  readonly shape: ReturnType<typeof resolveShape>;
  readonly face: ResolvedFace;
  readonly gaze: HeadGaze;
  readonly colors: AvatarColors;
}

interface ResolvedOptions {
  readonly scene: Scene;
  readonly paused: boolean;
  readonly follow: boolean;
  readonly level: number | undefined;
  readonly speech: SpeechTiming | undefined;
  readonly onRenderStatus: AvatarOptions["onRenderStatus"];
  readonly onMaterialError: AvatarOptions["onMaterialError"];
}

function resolveScene(options: AvatarOptions, previous?: Scene): Scene {
  const {
    state = DEFAULT_STATE,
    shape = DEFAULT_SHAPE,
    expression = DEFAULT_EXPRESSION,
    view = "auto",
    theme = "light",
    material,
    size = DEFAULT_SIZE,
  } = options;
  const body = previous?.sourceShape === shape ? previous.shape : resolveShape(shape);
  const color = options.color ?? body.color;
  const sameFace = previous?.expression === expression;
  const sameView = sameFace && previous.view === view;
  const samePalette = previous?.color === color && previous.theme === theme;
  if (
    sameView &&
    samePalette &&
    previous.shape === body &&
    previous.targetState === state &&
    previous.material === material &&
    previous.size === size
  ) {
    return previous;
  }

  const face = sameFace ? previous.face : resolveExpression(expression);
  return {
    targetState: state,
    sourceShape: shape,
    expression,
    view,
    color,
    theme,
    material,
    size: checkNumber(size, "size", Number.MIN_VALUE),
    state: resolveState(state),
    shape: body,
    face,
    gaze: sameView ? previous.gaze : resolveGaze(face.gaze, view),
    colors: samePalette ? previous.colors : resolveColor(color, theme),
  };
}

function resolveOptions(options: AvatarOptions, previous?: ResolvedOptions): ResolvedOptions {
  const {
    paused = false,
    follow = false,
    level,
    speech,
    onRenderStatus,
    onMaterialError,
  } = options;
  if (level !== undefined) {
    checkNumber(level, "level", 0, 1);
  }
  return {
    scene: resolveScene(options, previous?.scene),
    paused,
    follow,
    level,
    speech: speech && resolveSpeech(speech, previous?.speech),
    onRenderStatus,
    onMaterialError,
  };
}

export { DEFAULT_SIZE, resolveOptions };
export type { ResolvedOptions, Scene };
