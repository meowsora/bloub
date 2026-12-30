import { resolveColor, sameColors } from "../catalog/colors.js";
import {
  DEFAULT_EXPRESSION,
  expressionView,
  resolveExpression,
  sameExpression,
  sameGaze,
} from "../catalog/expressions.js";
import { DEFAULT_SHAPE, resolveShape } from "../catalog/shapes.js";
import type { AvatarColors } from "../drawing.js";
import type { Face } from "../geometry/face.js";
import type { FittedShape } from "../geometry/shape.js";
import type { MaterialValue } from "../materials/value.js";
import type { Clip } from "../states/define.js";
import { DEFAULT_STATE, resolveState } from "../states/index.js";
import type { StateValue } from "../states/index.js";
import { checkNumber } from "../validation.js";
import { resolveSpeech } from "./speech.js";
import type { SpeechTiming } from "./speech.js";
import type { AvatarOptions } from "./types.js";

/** Default canvas side in CSS pixels. */
const DEFAULT_SIZE = 320;

interface Scene {
  readonly state: Clip;
  /** Preserve the caller's state identity alongside the resolved playback clip. */
  readonly targetState: StateValue;
  readonly shape: FittedShape;
  readonly face: Face;
  readonly colors: AvatarColors;
  readonly material: MaterialValue;
  readonly size: number;
  readonly paused: boolean;
  readonly follow: boolean;
}

interface ResolvedOptions {
  readonly scene: Scene;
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
    material,
    theme = "light",
    color,
    size = DEFAULT_SIZE,
    paused = false,
    follow = false,
    view = "auto",
  } = options;

  checkNumber(size, "size", Number.MIN_VALUE);
  const body = resolveShape(shape);
  const rest = resolveExpression(expression);
  if (!rest) {
    throw new TypeError("Invalid expression");
  }
  const colors = resolveColor(color ?? body.color, theme);
  if (!colors) {
    throw new TypeError("Invalid color");
  }

  const face = expressionView(rest, view);
  const sameFace =
    previous && sameGaze(previous.face.gaze, face.gaze) && sameExpression(previous.face, face);
  return {
    state: resolveState(state),
    targetState: state,
    shape: body.shape,
    face: sameFace ? previous.face : face,
    material,
    colors: previous && sameColors(previous.colors, colors) ? previous.colors : colors,
    size,
    paused,
    follow,
  };
}

function resolveOptions(options: AvatarOptions, previous?: ResolvedOptions): ResolvedOptions {
  const { level, speech, onRenderStatus, onMaterialError } = options;
  if (level !== undefined) {
    checkNumber(level, "level", 0, 1);
  }
  return {
    scene: resolveScene(options, previous?.scene),
    level,
    speech: speech && resolveSpeech(speech, previous?.speech),
    onRenderStatus,
    onMaterialError,
  };
}

/** A held frame ignores changes to audio, pointer tracking and listeners. */
function sameHeldFrame(a: Scene, b: Scene) {
  return (
    a.paused &&
    b.paused &&
    a.state === b.state &&
    a.targetState === b.targetState &&
    a.face === b.face &&
    a.shape === b.shape &&
    a.colors === b.colors &&
    a.material === b.material &&
    a.size === b.size
  );
}

export { DEFAULT_SIZE, resolveOptions, sameHeldFrame };
export type { ResolvedOptions, Scene };
