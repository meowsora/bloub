import {
  checkGap,
  checkGaze,
  createEye,
  createEyePair,
  applyOpticalSizing,
  patchEye,
  patchGaze,
} from "../geometry/face.js";
import type { EyeShape, Face, HeadGaze, ResolvedEye, ResolvedFace } from "../geometry/face.js";
import { checkNumber } from "../validation.js";

type ExpressionId = (typeof DEFINITIONS)[number]["face"]["id"];

type View = "auto" | keyof typeof VIEWS;

interface Expression extends Face {
  readonly id: ExpressionId;
}

/** Shape the eyelids keep while the eyes widen, blink and wink. */
type LidStyle = "open" | "round" | "narrow" | "arc" | "drooping";

/** Resting gaze in degrees, center spacing and eye dimensions in reference radii, then the motion style. */
const DEFINITIONS = [
  createPresetExpression("natural", {
    gaze: { yaw: 12, pitch: 8, roll: -4 },
    gap: 0.535,
    eyes: createEyePair({ width: 0.216, height: 0.453 }),
  }),
  createPresetExpression("focus", {
    gaze: { yaw: 0, pitch: -5, roll: 0 },
    gap: 0.45,
    eyes: createEyePair({ width: 0.245, height: 0.218, dy: 0.005, oval: 0.84 }),
    durationScale: 0.81,
    amplitude: 0.84,
  }),
  createPresetExpression("curious", {
    gaze: { yaw: 11, pitch: 11, roll: -7 },
    gap: 0.605,
    eyes: [
      createEye({ width: 0.366, height: 0.51, oval: 0.66 }),
      createEye({ width: 0.195, height: 0.245, dy: -0.055, oval: 0.78 }),
    ],
    durationScale: 1.08,
    amplitude: 1.11,
  }),
  createPresetExpression("unsure", {
    gaze: { yaw: -5, pitch: 0, roll: 3 },
    gap: 0.584,
    eyes: [
      createEye({ width: 0.397, height: 0.142, tilt: -18, dy: -0.109 }),
      createEye({ width: 0.244, height: 0.382, dy: 0.058, oval: 0.25 }),
    ],
    durationScale: 1.09,
    amplitude: 0.88,
    lid: "narrow",
  }),
  createPresetExpression("smile", {
    gaze: { yaw: 0, pitch: 3, roll: 0 },
    gap: 0.674,
    eyes: createEyePair({ width: 0.478, height: 0.134, bend: 0.108, dy: -0.072 }),
    durationScale: 0.96,
    amplitude: 0.96,
    lid: "arc",
  }),
  createPresetExpression("surprise", {
    gaze: { yaw: 0, pitch: 3, roll: 0 },
    gap: 0.762,
    eyes: createEyePair({ width: 0.422, height: 0.422, dy: 0.04, oval: 1 }),
    durationScale: 0.9,
    amplitude: 0.9,
    lid: "round",
  }),
  createPresetExpression("concern", {
    gaze: { yaw: 0, pitch: -12, roll: 0 },
    gap: 0.588,
    eyes: createEyePair({ width: 0.42, height: 0.15, tilt: -34, bend: -0.022, dy: 0.06 }),
    durationScale: 1.18,
    amplitude: 0.78,
  }),
  createPresetExpression("firm", {
    gaze: { yaw: 0, pitch: 1, roll: 0 },
    gap: 0.732,
    eyes: createEyePair({ width: 0.422, height: 0.16, tilt: 33, dy: 0.03 }),
    durationScale: 0.94,
    amplitude: 0.91,
  }),
  createPresetExpression("drowsy", {
    gaze: { yaw: -5, pitch: -10, roll: 5 },
    gap: 0.644,
    eyes: createEyePair({ width: 0.42, height: 0.144, bend: -0.05, dy: 0.115 }),
    durationScale: 1.24,
    amplitude: 0.76,
    lid: "drooping",
  }),
];
/** Fixed camera angles in degrees, shared by every expression using the same view. */
const VIEWS = {
  center: { yaw: 0, pitch: 0, roll: 0 },
  up: { yaw: 28.49, pitch: 28.62, roll: -13 },
  side: { yaw: -30, pitch: 3, roll: 4 },
};

/** Resting faces before view and size adjustments. */
const EXPRESSIONS: readonly Expression[] = DEFINITIONS.map(({ face }) => face);
/** Resting expression when none is selected. */
const DEFAULT_EXPRESSION = "natural" satisfies ExpressionId;

/** A raw Face may carry unrelated application IDs. Only catalog IDs select a motion profile. */
const definitionsById = new Map<unknown, { face: Expression & ResolvedFace; style: Style }>(
  DEFINITIONS.map((definition) => [definition.face.id, definition]),
);
/** Motion of plain face geometry. */
const NATURAL_STYLE = definitionsById.get(DEFAULT_EXPRESSION)!.style;
/** Resolve each read-only face once, including copies with new eyes. */
const resolvedFaces = new WeakMap<Face, ResolvedFace>();

/** Keep the style across view changes without treating a user-provided name as a preset. */
const STYLE = Symbol("expression");

type ViewValue = View | Partial<HeadGaze>;

type ExpressionValue = ExpressionId | Face | CustomExpression;

type Blink = (eye: ResolvedEye, side: "left" | "right") => EyeShape;

/** Multipliers for the duration and travel of adaptive actions. */
interface MotionStyle {
  readonly durationScale?: number;
  readonly amplitude?: number;
}

interface ExpressionOptions {
  readonly name?: string;
  readonly from?: ExpressionValue;
  readonly gap?: number;
  readonly gaze?: Partial<HeadGaze>;
  readonly both?: Partial<EyeShape>;
  readonly left?: Partial<EyeShape>;
  readonly right?: Partial<EyeShape>;
  readonly motion?: MotionStyle;
  readonly blink?: Blink;
}

interface Style extends Required<MotionStyle> {
  readonly preset: ExpressionId;
  readonly lid: LidStyle;
  readonly blink?: Blink | undefined;
}

interface CustomExpression extends ResolvedFace {
  readonly name: string;
  readonly [STYLE]: Style;
}

interface PresetExpression extends MotionStyle, ResolvedFace {
  readonly lid?: LidStyle;
}

function createPresetExpression<Id extends string>(
  id: Id,
  { gaze, gap, eyes, durationScale = 1, amplitude = 1, lid = "open" }: PresetExpression,
) {
  return {
    face: { id, gaze, gap, eyes },
    style: { preset: id, durationScale, amplitude, lid },
  };
}

function styleOf(face: Face & { readonly [STYLE]?: Style; readonly id?: unknown }): Style {
  return face[STYLE] ?? definitionsById.get(face.id)?.style ?? NATURAL_STYLE;
}

function resolveExpression(value: ExpressionValue): ResolvedFace {
  if (typeof value === "string") {
    return definitionsById.get(value)!.face;
  }
  const cached = resolvedFaces.get(value);
  if (cached) {
    return cached;
  }
  const { gaze, gap, eyes } = value;
  const id = "id" in value && definitionsById.get(value.id)?.face.id;
  const face: ResolvedFace = {
    ...(STYLE in value ? { name: value.name, [STYLE]: value[STYLE] } : id && { id }),
    gaze: checkGaze(gaze),
    gap: checkGap(gap),
    eyes: [patchEye(eyes[0]), patchEye(eyes[1])],
  };
  resolvedFaces.set(value, face);
  return face;
}

function defineExpression({
  name = "custom",
  from = DEFAULT_EXPRESSION,
  motion = {},
  gaze,
  gap,
  both,
  left,
  right,
  blink,
}: ExpressionOptions): CustomExpression {
  const base = resolveExpression(from);
  const inherited = styleOf(base);
  const { durationScale = inherited.durationScale, amplitude = inherited.amplitude } = motion;

  const result: CustomExpression = {
    name,
    [STYLE]: {
      ...inherited,
      durationScale: checkNumber(durationScale, "durationScale", Number.MIN_VALUE),
      amplitude: checkNumber(amplitude, "amplitude", 0),
      blink: blink ?? inherited.blink,
    },
    gaze: gaze ? patchGaze(base.gaze, gaze) : base.gaze,
    gap: checkGap(gap ?? base.gap),
    eyes: [
      patchEye(patchEye(base.eyes[0], both), left),
      patchEye(patchEye(base.eyes[1], both), right),
    ],
  };
  resolvedFaces.set(result, result);
  return result;
}

/** The player animates the gaze independently of the expression. */
function resolveGaze(base: HeadGaze, view: ViewValue): HeadGaze {
  if (view === "auto") {
    return base;
  }
  return typeof view === "string" ? VIEWS[view] : patchGaze(base, view);
}

/** Resolve a resting expression for headless use at a fixed size. */
function expressionAt(
  expression: ExpressionId | Expression,
  view: ViewValue,
  size: number,
): Expression;
function expressionAt(
  expression: CustomExpression,
  view: ViewValue,
  size: number,
): CustomExpression;
function expressionAt(expression: ExpressionValue, view: ViewValue, size: number): Face;
function expressionAt(expression: ExpressionValue, view: ViewValue, size: number): Face {
  checkNumber(size, "size", Number.MIN_VALUE);
  const face = resolveExpression(expression);
  return { ...face, ...applyOpticalSizing(face, size), gaze: resolveGaze(face.gaze, view) };
}

export {
  EXPRESSIONS,
  DEFAULT_EXPRESSION,
  expressionAt,
  resolveGaze,
  defineExpression,
  resolveExpression,
  styleOf,
};

export type {
  ExpressionId,
  Expression,
  View,
  ExpressionOptions,
  ExpressionValue,
  CustomExpression,
  ViewValue,
};
