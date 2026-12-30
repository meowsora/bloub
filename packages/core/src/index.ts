export { createEngine } from "./animation/engine.js";
export type { AvatarEngine, EngineOptions } from "./animation/engine.js";
export type { SpeechTiming } from "./animation/speech.js";

export { COLORS, DEFAULT_COLOR, defineColor } from "./catalog/colors.js";
export type {
  ColorId,
  PaletteColor,
  Theme,
  ColorValue,
  ColorOptions,
  CustomColor,
} from "./catalog/colors.js";
export {
  DEFAULT_EXPRESSION,
  EXPRESSIONS,
  expressionAt,
  defineExpression,
} from "./catalog/expressions.js";
export type {
  Expression,
  ExpressionId,
  View,
  ExpressionValue,
  ExpressionOptions,
  CustomExpression,
  ViewValue,
} from "./catalog/expressions.js";
export { DEFAULT_SHAPE, SHAPES, defineShape } from "./catalog/shapes.js";
export type { Shape, ShapeId, ShapeOptions, ShapeValue, CustomShape } from "./catalog/shapes.js";

export type { AvatarColors, Rgb, Frame, Transform } from "./frame.js";

export type { EyeShape, Face, HeadGaze } from "./geometry/face.js";
export type { ShapeGeometry } from "./geometry/shape.js";
export type { RenderedEye } from "./geometry/projection.js";
export type { Point, Silhouette } from "./geometry/silhouette.js";

export type { ActionDirection } from "./motion/clip.js";
export type { Look } from "./motion/look.js";
export { DEFAULT_STATE, STATES, ACTIONS } from "./motion/registry.js";
export type {
  StateId,
  ActionId,
  ActionValue,
  StateValue,
  CustomAction,
  CustomState,
} from "./motion/registry.js";
export { defineAction, defineState } from "./motion/custom.js";
export type {
  ActionOptions,
  StateOptions,
  ActionPose,
  StatePose,
  MotionPose,
} from "./motion/custom.js";
