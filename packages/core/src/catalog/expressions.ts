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
  presetExpression("natural", [12, 8, -4], 0.535, createEyePair(0.216, 0.453)),
  presetExpression("focus", [0, -5, 0], 0.45, createEyePair(0.245, 0.218, 0, 0, 0.005, 0.84), {
    durationScale: 0.81,
    amplitude: 0.84,
  }),
  presetExpression(
    "curious",
    [11, 11, -7],
    0.605,
    [createEye(0.366, 0.51, 0, 0, 0, 0.66), createEye(0.195, 0.245, 0, 0, -0.055, 0.78)],
    { durationScale: 1.08, amplitude: 1.11 },
  ),
  presetExpression(
    "unsure",
    [-5, 0, 3],
    0.584,
    [createEye(0.397, 0.142, -18, 0, -0.109), createEye(0.244, 0.382, 0, 0, 0.058, 0.25)],
    { durationScale: 1.09, amplitude: 0.88, lid: "narrow" },
  ),
  presetExpression("smile", [0, 3, 0], 0.674, createEyePair(0.478, 0.134, 0, 0.108, -0.072), {
    durationScale: 0.96,
    amplitude: 0.96,
    lid: "arc",
  }),
  presetExpression("surprise", [0, 3, 0], 0.762, createEyePair(0.422, 0.422, 0, 0, 0.04, 1), {
    durationScale: 0.9,
    amplitude: 0.9,
    lid: "round",
  }),
  presetExpression("concern", [0, -12, 0], 0.588, createEyePair(0.42, 0.15, -34, -0.022, 0.06), {
    durationScale: 1.18,
    amplitude: 0.78,
  }),
  presetExpression("firm", [0, 1, 0], 0.732, createEyePair(0.422, 0.16, 33, 0, 0.03), {
    durationScale: 0.94,
    amplitude: 0.91,
  }),
  presetExpression("drowsy", [-5, -10, 5], 0.644, createEyePair(0.42, 0.144, 0, -0.05, 0.115), {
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

function presetExpression<Id extends string>(
  id: Id,
  [yaw, pitch, roll]: readonly [number, number, number],
  gap: number,
  eyes: ResolvedFace["eyes"],
  { durationScale = 1, amplitude = 1, lid = "open" }: MotionStyle & { lid?: LidStyle } = {},
) {
  return {
    face: { id, gaze: { yaw, pitch, roll }, gap, eyes },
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
