import {
  DEFAULT_SHAPE,
  DEFAULT_EXPRESSION,
  DEFAULT_STATE,
  DEFAULT_MATERIAL,
  DEFAULT_COLOR,
  SHAPES,
  EXPRESSIONS,
  STATES,
} from "@meowsora/bloub-react";
import type {
  ColorId,
  MaterialId,
  ShapeId,
  StateId,
  ExpressionId,
  View,
  AvatarOptions,
} from "@meowsora/bloub-react";

import { previewSize } from "./constants.js";

interface Preset {
  shape: ShapeId;
  color: ColorId | `#${string}`;
  material: MaterialId;
  expression: ExpressionId;
  state: StateId;
}

interface Settings extends Preset {
  view: View;
  level: number | undefined;
  size: number;
  follow: boolean;
  brush: boolean;
}

type Update = (patch: Partial<Settings>) => void;

const defaultPreset: Preset = {
  shape: DEFAULT_SHAPE,
  material: DEFAULT_MATERIAL,
  expression: DEFAULT_EXPRESSION,
  state: DEFAULT_STATE,
  color: DEFAULT_COLOR,
};

const initialSettings: Settings = {
  ...defaultPreset,
  view: "auto",
  size: previewSize,
  level: undefined,
  follow: true,
  brush: true,
};

const brushedPlush = { type: "plush", brush: true } as const;

function presetMaterial(material: MaterialId, brush: boolean) {
  return material === "plush" && brush ? brushedPlush : material;
}

function supportsFollow(state: StateId) {
  return STATES.some((item) => item.id === state && item.follow);
}

function supportsLevel(state: StateId) {
  return state === "listen" || state === "speak";
}

function avatarOptions(settings: Settings): AvatarOptions {
  const { brush, material, follow, ...rest } = settings;

  return {
    ...rest,
    material: presetMaterial(material, brush),
    follow: follow && supportsFollow(rest.state),
  };
}

function pick<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)]!;
}

function shuffled(current: Preset): Preset {
  const shape = pick(SHAPES.filter((item) => item.id !== current.shape));

  return {
    ...current,
    shape: shape.id,
    expression: pick(EXPRESSIONS).id,
    state: pick(STATES.filter((s) => s.id !== "sleep")).id,
  };
}

export {
  defaultPreset,
  initialSettings,
  avatarOptions,
  presetMaterial,
  shuffled,
  supportsFollow,
  supportsLevel,
};
export type { Preset, Settings, Update };
