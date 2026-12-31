import { checkSpeech } from "../animation/speech.js";
import type { SpeechTiming } from "../animation/speech.js";
import { colorKeyOf, resolveColor } from "../catalog/colors.js";
import type { ColorValue } from "../catalog/colors.js";
import { DEFAULT_EXPRESSION, resolveExpression, resolveGaze } from "../catalog/expressions.js";
import { DEFAULT_SHAPE, resolveShape, resolveShapeColor } from "../catalog/shapes.js";
import type { AvatarColors } from "../frame.js";
import type { HeadGaze, ResolvedFace } from "../geometry/face.js";
import type { FittedShape } from "../geometry/shape.js";
import { ADAPT_PRESET } from "../materials/material.js";
import type { MaterialValue } from "../materials/material.js";
import type { StateClip } from "../motion/clip.js";
import { DEFAULT_STATE, resolveState } from "../motion/registry.js";
import type { StateValue } from "../motion/registry.js";
import { checkNumber } from "../validation.js";
import type { AvatarOptions } from "./types.js";

/** Default canvas side in CSS pixels. */
const DEFAULT_SIZE = 320;

/** Keep the inputs by reference, even when a framework reuses its props object. */
interface Scene extends Pick<AvatarOptions, "view" | "material"> {
  readonly targetState: StateValue;
  readonly size: number;
  readonly state: StateClip;
  readonly shape: FittedShape;
  readonly face: ResolvedFace;
  readonly gaze: HeadGaze;
  /** Compare colors by value so hosts can pass inline objects. */
  readonly palette: string;
  readonly colors: AvatarColors;
}

interface ResolvedOptions {
  readonly scene: Scene;
  readonly paused: boolean;
  readonly follow: boolean;
  readonly maxFps: number | undefined;
  readonly level: number | undefined;
  readonly speech: SpeechTiming | undefined;
  readonly onRenderStatus: AvatarOptions["onRenderStatus"];
  readonly onMaterialError: AvatarOptions["onMaterialError"];
}

/** Let the material tune presets. Custom colors stay exactly as given. */
function resolveColors(color: ColorValue, material: MaterialValue): AvatarColors {
  const colors = resolveColor(color);
  return typeof color === "string" ? material[ADAPT_PRESET](colors) : colors;
}

function resolveScene(
  {
    state = DEFAULT_STATE,
    shape = DEFAULT_SHAPE,
    expression = DEFAULT_EXPRESSION,
    view = "auto",
    color = resolveShapeColor(shape),
    material,
    size = DEFAULT_SIZE,
  }: AvatarOptions,
  previous?: Scene,
): Scene {
  const body = resolveShape(shape);
  const face = resolveExpression(expression);
  const sameView = previous?.face === face && previous.view === view;
  const palette = colorKeyOf(color);
  const samePalette = previous?.palette === palette && previous.material === material;
  if (
    sameView &&
    samePalette &&
    previous.shape === body &&
    previous.targetState === state &&
    previous.size === size
  ) {
    return previous;
  }

  return {
    targetState: state,
    view,
    palette,
    material,
    size: checkNumber(size, "size", Number.MIN_VALUE),
    state: resolveState(state),
    shape: body,
    face,
    gaze: sameView ? previous.gaze : resolveGaze(face.gaze, view),
    colors: samePalette ? previous.colors : resolveColors(color, material),
  };
}

function resolveOptions(options: AvatarOptions, previous?: ResolvedOptions): ResolvedOptions {
  const {
    paused = false,
    follow = false,
    maxFps,
    level,
    speech,
    onRenderStatus,
    onMaterialError,
  } = options;
  if (level !== undefined) {
    checkNumber(level, "level", 0, 1);
  }
  if (maxFps !== undefined) {
    checkNumber(maxFps, "maxFps", Number.MIN_VALUE);
  }
  return {
    scene: resolveScene(options, previous?.scene),
    paused,
    follow,
    maxFps,
    level,
    speech: speech && checkSpeech(speech, previous?.speech),
    onRenderStatus,
    onMaterialError,
  };
}

export { DEFAULT_SIZE, resolveOptions };
export type { ResolvedOptions, Scene };
