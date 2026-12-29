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
import type { MaterialValue } from "../materials/custom.js";
import { DEFAULT_MATERIAL, isValidMaterial, sameMaterial } from "../materials/index.js";
import type { Clip } from "../states/define.js";
import { DEFAULT_STATE, resolveState } from "../states/index.js";
import type { StateValue } from "../states/index.js";
import { checkFields, checkNumber } from "../validation.js";
import { resolveSpeech } from "./speech.js";
import type { SpeechTiming } from "./speech.js";
import type { AvatarOptions } from "./types.js";

/** Keep the runtime allowlist exhaustive as public options change. */
const FIELDS = Object.keys({
  state: true,
  shape: true,
  expression: true,
  view: true,
  theme: true,
  color: true,
  material: true,
  size: true,
  paused: true,
  follow: true,
  level: true,
  speech: true,
  onMaterialError: true,
  onRenderStatus: true,
} satisfies Record<keyof AvatarOptions, true>);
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
  /** Keep the requested fields so a patch can reapply shape and theme defaults. */
  readonly source: Readonly<AvatarOptions>;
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
    material = DEFAULT_MATERIAL,
    theme = "light",
    color,
    size = DEFAULT_SIZE,
    paused = false,
    follow = false,
    view = "auto",
  } = options;

  if (theme !== "light" && theme !== "dark") {
    throw new TypeError("Expected a light or dark theme");
  }
  if (typeof paused !== "boolean" || typeof follow !== "boolean") {
    throw new TypeError("Expected boolean paused and follow options");
  }
  checkNumber(size, "size", Number.MIN_VALUE);
  const body = resolveShape(shape);
  const rest = resolveExpression(expression);
  if (!rest) {
    throw new TypeError("Invalid expression");
  }
  if (!isValidMaterial(material)) {
    throw new TypeError("Invalid material");
  }
  const colors = resolveColor(color === undefined ? body.color : color, theme);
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
    material: previous && sameMaterial(previous.material, material) ? previous.material : material,
    colors: previous && sameColors(previous.colors, colors) ? previous.colors : colors,
    size,
    paused,
    follow,
  };
}

function resolveOptions(
  input: AvatarOptions,
  previous?: ResolvedOptions,
  mode: "replace" | "patch" = "replace",
): ResolvedOptions {
  checkFields(input, FIELDS, "avatar");
  const options: AvatarOptions = mode === "patch" ? { ...previous?.source } : {};
  // Read each supplied field once, including getters on the caller's prototype.
  for (const key of FIELDS) {
    if (key in input) {
      Reflect.set(options, key, Reflect.get(input, key));
    }
  }

  const { level, speech, onRenderStatus, onMaterialError } = options;
  if (onRenderStatus !== undefined && typeof onRenderStatus !== "function") {
    throw new TypeError("Expected an onRenderStatus function");
  }
  if (onMaterialError !== undefined && typeof onMaterialError !== "function") {
    throw new TypeError("Expected an onMaterialError function");
  }
  if (level !== undefined) {
    checkNumber(level, "level", 0, 1);
  }
  return {
    source: options,
    scene: resolveScene(options, previous?.scene),
    level,
    speech: speech === undefined ? undefined : resolveSpeech(speech, previous?.speech),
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
