import { expect, test } from "vitest";

import {
  createEngine,
  defineAction,
  defineColor,
  defineExpression,
  defineShape,
  defineState,
} from "../../packages/core/src/index.js";
import { flat } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";

test("materials cannot replace a color or change a channel in a shared palette", () => {
  const custom = defineColor({ body: "#123456", dark: { eyes: "#abcdef" } });
  for (const color of ["blue", custom, "#123456"] as const) {
    for (const theme of ["light", "dark"] as const) {
      const { colors } = resolveOptions({ material: flat, color, theme }).scene;
      for (const role of ["body", "eyes"] as const) {
        const rgb = colors[role];
        expect(Reflect.set(colors, role, rgb)).toBe(false);
        expect(Reflect.set(rgb, 0, rgb[0])).toBe(false);
      }
    }
  }
});

test("shape profiles need a nonempty array of finite nonnegative radii and some area", () => {
  for (const radii of [[], [0, 0], [1, -1], [NaN], [Infinity]]) {
    expect(() => defineShape({ radii })).toThrow(RangeError);
  }
  expect(() => defineShape({ radii: [1], safeRadii: [-1] })).toThrow(RangeError);
});

test("a per-eye override cannot hide an invalid shared patch", () => {
  expect(() =>
    defineExpression({
      both: { open: 2 },
      left: { open: 1 },
      right: { open: 1 },
    }),
  ).toThrow(RangeError);
});

test("engine and player reject invalid voice levels without clamping them", () => {
  const avatar = createEngine();
  for (const level of [-0.1, 1.1, NaN]) {
    expect(() => avatar.setLevel(level)).toThrow(RangeError);
    expect(() => resolveOptions({ material: flat, level })).toThrow(RangeError);
  }
});

test("speech timing rejects negative time and out-of-order accents", () => {
  expect(() => resolveOptions({ material: flat, speech: { time: -1, accents: [] } })).toThrow(
    RangeError,
  );
  expect(() => resolveOptions({ material: flat, speech: { time: 0, accents: [1, 0.5] } })).toThrow(
    RangeError,
  );
});

test("the poster must be inside the loop and gestures must have positive duration", () => {
  const pose = () => undefined;
  expect(() => defineState({ duration: 1, posterAt: 1, pose })).toThrow(RangeError);
  expect(() => defineAction({ duration: 0, pose })).toThrow(RangeError);
});

test("a custom pose cannot collapse the body", () => {
  const state = defineState({ duration: 1, pose: (_, p) => p.move({ squash: -1 }) });
  expect(() => createEngine({ state }).sample(0)).toThrow(RangeError);
});
