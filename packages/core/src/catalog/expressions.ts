import { MAX_EYE_GAP } from "../constants.js";
import { createFace, eye, eyePair, opticalFace } from "../geometry/face.js";
import type { EyeShape, Face, HeadGaze, ResolvedEye, ResolvedFace } from "../geometry/face.js";
import { checkNumber } from "../validation.js";

type ExpressionId = (typeof expressions)[number]["id"];

type View = "auto" | keyof typeof views;

interface Expression extends Face {
  readonly id: ExpressionId;
}

/** Resting gaze in degrees, center spacing and eye dimensions in reference radii. */
const expressions = [
  { id: "natural", ...createFace([12, 8, -4], 0.535, eyePair(0.216, 0.453)) },
  { id: "focus", ...createFace([0, -5, 0], 0.45, eyePair(0.245, 0.218, 0, 0, 0.005, 0.84)) },
  {
    id: "curious",
    ...createFace([11, 11, -7], 0.605, [
      eye(0.366, 0.51, 0, 0, 0, 0.66),
      eye(0.195, 0.245, 0, 0, -0.055, 0.78),
    ]),
  },
  {
    id: "unsure",
    ...createFace([-5, 0, 3], 0.584, [
      eye(0.397, 0.142, -18, 0, -0.109),
      eye(0.244, 0.382, 0, 0, 0.058, 0.25),
    ]),
  },
  { id: "smile", ...createFace([0, 3, 0], 0.674, eyePair(0.478, 0.134, 0, 0.108, -0.072)) },
  { id: "surprise", ...createFace([0, 3, 0], 0.762, eyePair(0.422, 0.422, 0, 0, 0.04, 1)) },
  { id: "concern", ...createFace([0, -12, 0], 0.588, eyePair(0.42, 0.15, -34, -0.022, 0.06)) },
  { id: "firm", ...createFace([0, 1, 0], 0.732, eyePair(0.422, 0.16, 33, 0, 0.03)) },
  { id: "drowsy", ...createFace([-5, -10, 5], 0.644, eyePair(0.42, 0.144, 0, -0.05, 0.115)) },
] as const;
/** Fixed camera angles in degrees, shared by every expression using the same view. */
const views = {
  center: { yaw: 0, pitch: 0, roll: 0 },
  up: { yaw: 28.49, pitch: 28.62, roll: -13 },
  side: { yaw: -30, pitch: 3, roll: 4 },
};

/** Resting faces before view and size adjustments. */
const EXPRESSIONS: readonly Expression[] = expressions;
/** Resting expression when none is selected. */
const DEFAULT_EXPRESSION = "natural" satisfies ExpressionId;

/** A raw Face may carry unrelated application IDs. Only catalog IDs select a motion profile. */
const presets = new Map<unknown, { face: Expression & ResolvedFace; style: Style }>(
  expressions.map((face) => [face.id, { face, style: { preset: face.id, blink: undefined } }]),
);
/** Motion used by plain face geometry. */
const natural = presets.get(DEFAULT_EXPRESSION)!;
/** Resolve each read-only face once, including copies with new eyes. */
const resolvedFaces = new WeakMap<Face, ResolvedFace>();

/** Keep the style across view changes without treating a user-provided name as a preset. */
const STYLE = Symbol("expression");

type ViewValue = View | Partial<HeadGaze>;

type ExpressionValue = ExpressionId | Face | CustomExpression;

type Blink = (eye: ResolvedEye, side: "left" | "right") => EyeShape;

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

interface Style extends MotionStyle {
  readonly preset: ExpressionId;
  readonly blink: Blink | undefined;
}

interface CustomExpression extends ResolvedFace {
  readonly name: string;
  readonly [STYLE]: Style;
}

/** Plain faces use the natural motion profile. */
function styleOf(face: Face & { readonly [STYLE]?: Style; readonly id?: unknown }): Style {
  return face[STYLE] ?? (presets.get(face.id) ?? natural).style;
}

function validGaze({ yaw, pitch, roll }: HeadGaze) {
  return Number.isFinite(yaw) && Number.isFinite(pitch) && Number.isFinite(roll);
}

/** Read the declared fields once so the result can be used as plain pose data. */
function patchEye(base: EyeShape, patch: Partial<EyeShape> = {}): ResolvedEye {
  return {
    width: checkNumber(patch.width ?? base.width, "eye width", Number.MIN_VALUE),
    height: checkNumber(patch.height ?? base.height, "eye height", Number.MIN_VALUE),
    open: checkNumber(patch.open ?? base.open, "eye openness", 0, 1),
    tilt: checkNumber(patch.tilt ?? base.tilt, "eye tilt"),
    bend: checkNumber(patch.bend ?? base.bend ?? 0, "eye bend"),
    dy: checkNumber(patch.dy ?? base.dy ?? 0, "eye offset"),
    oval: checkNumber(patch.oval ?? base.oval ?? 0, "eye oval", 0, 1),
  };
}

function patchGaze(base: HeadGaze, patch: Partial<HeadGaze>): HeadGaze {
  const { yaw = base.yaw, pitch = base.pitch, roll = base.roll } = patch;
  const result = { yaw, pitch, roll };
  if (!validGaze(result)) {
    throw new RangeError("Expected finite gaze angles");
  }
  return result;
}

function resolveExpression(value: ExpressionValue): ResolvedFace {
  if (typeof value === "string") {
    return presets.get(value)!.face;
  }
  const cached = resolvedFaces.get(value);
  if (cached) {
    return cached;
  }
  const { gaze, gap, eyes } = value;
  if (!(gap > 0 && gap <= MAX_EYE_GAP) || !validGaze(gaze)) {
    throw new RangeError("Invalid expression geometry");
  }
  const preset = "id" in value && presets.get(value.id);
  const face: ResolvedFace = {
    ...(STYLE in value
      ? { name: value.name, [STYLE]: value[STYLE] }
      : preset && { id: preset.face.id }),
    gaze,
    gap,
    eyes: [patchEye(eyes[0]), patchEye(eyes[1])],
  };
  resolvedFaces.set(value, face);
  return face;
}

function defineExpression({
  name = "custom",
  from = DEFAULT_EXPRESSION,
  motion,
  gaze,
  gap,
  both,
  left,
  right,
  blink,
}: ExpressionOptions): CustomExpression {
  const base = resolveExpression(from);
  const inherited = styleOf(base);
  if (motion?.durationScale !== undefined) {
    checkNumber(motion.durationScale, "durationScale", Number.MIN_VALUE);
  }
  if (motion?.amplitude !== undefined) {
    checkNumber(motion.amplitude, "amplitude", 0);
  }

  function adjust(shape: ResolvedEye, patch?: Partial<EyeShape>) {
    const shared = both ? patchEye(shape, both) : shape;
    return patch ? patchEye(shared, patch) : shared;
  }

  const result: CustomExpression = {
    name,
    [STYLE]: { ...inherited, ...motion, blink: blink ?? inherited.blink },
    gaze: gaze ? patchGaze(base.gaze, gaze) : base.gaze,
    gap: checkNumber(gap ?? base.gap, "gap", Number.MIN_VALUE, MAX_EYE_GAP),
    eyes: [adjust(base.eyes[0], left), adjust(base.eyes[1], right)],
  };
  resolvedFaces.set(result, result);
  return result;
}

/** The player animates the gaze independently of the expression. */
function resolveGaze(base: HeadGaze, view: ViewValue): HeadGaze {
  if (view === "auto") {
    return base;
  }
  return typeof view === "string" ? views[view] : patchGaze(base, view);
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
  return { ...face, ...opticalFace(face, size), gaze: resolveGaze(face.gaze, view) };
}

export {
  EXPRESSIONS,
  DEFAULT_EXPRESSION,
  expressionAt,
  resolveGaze,
  defineExpression,
  resolveExpression,
  styleOf,
  patchEye,
  patchGaze,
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
