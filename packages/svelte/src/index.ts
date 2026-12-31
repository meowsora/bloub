import BloubBot from "./components/BloubBot.svelte";

export { BloubBot };
export {
  defineShape,
  defineExpression,
  defineState,
  defineAction,
  COLORS,
  DEFAULT_COLOR,
  DEFAULT_EXPRESSION,
  DEFAULT_SHAPE,
  DEFAULT_STATE,
  EXPRESSIONS,
  SHAPES,
  STATES,
  ACTIONS,
} from "@meowsora/bloub-core";

export type { BloubBotProps } from "./components/BloubBot.svelte";
export type {
  ColorValue,
  ColorOptions,
  ShapeOptions,
  ShapeValue,
  CustomShape,
  ExpressionOptions,
  ExpressionValue,
  CustomExpression,
  ViewValue,
  CustomAction,
  CustomState,
  StateOptions,
  ActionOptions,
  ActionValue,
  StateValue,
  StatePose,
  ActionPose,
  MotionPose,
  ActionDirection,
  ActionId,
  ColorId,
  ExpressionId,
  ShapeId,
  StateId,
  View,
} from "@meowsora/bloub-core";
export { defineMaterial, flat, plush, sticker, matrix } from "@meowsora/bloub-core/player";
export type {
  AvatarOptions,
  SpeechTiming,
  MaterialValue,
  CustomMaterial,
  MaterialDefinition,
  MaterialRenderer,
  MaterialContext,
  MaterialError,
  DrawInput,
  Paint,
  AvatarHandle,
  RenderStatus,
} from "@meowsora/bloub-core/player";
