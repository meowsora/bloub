import {
  DEFAULT_SHAPE,
  DEFAULT_EXPRESSION,
  DEFAULT_STATE,
  flat,
  plush,
  sticker,
  matrix,
  DEFAULT_COLOR,
  SHAPES,
  EXPRESSIONS,
  STATES,
} from "@meowsora/bloub-react";
import type {
  ColorId,
  ShapeId,
  StateId,
  ExpressionId,
  View,
  AvatarOptions,
} from "@meowsora/bloub-react";

import { previewSize } from "./constants";

const materials = [flat, plush, sticker, matrix] as const;

type BuiltInMaterial = (typeof materials)[number];

interface Preset {
  shape: ShapeId;
  color: ColorId | `#${string}`;
  material: BuiltInMaterial;
  expression: ExpressionId;
  state: StateId;
}

interface Settings extends Preset {
  view: View;
  level: number | undefined;
  size: number;
  follow: boolean;
  paused: boolean;
}

type Update = (patch: Partial<Settings>) => void;

const defaultPreset: Preset = {
  shape: DEFAULT_SHAPE,
  material: flat,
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
  paused: false,
};

function supportsFollow(state: StateId) {
  return STATES.some((item) => item.id === state && item.follow);
}

function supportsLevel(state: StateId) {
  return state === "listen" || state === "speak";
}

function avatarOptions(settings: Settings): AvatarOptions {
  return {
    ...settings,
    follow: settings.follow && supportsFollow(settings.state),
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
  materials,
  defaultPreset,
  initialSettings,
  avatarOptions,
  shuffled,
  supportsFollow,
  supportsLevel,
};
export type { BuiltInMaterial, Preset, Settings, Update };
