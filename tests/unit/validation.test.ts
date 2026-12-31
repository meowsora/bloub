import { expect, expectTypeOf, test } from "vitest";

import {
  createEngine,
  defineAction,
  defineExpression,
  defineShape,
  defineState,
} from "../../packages/core/src/index.js";
import type {
  ActionOptions,
  ColorValue,
  CustomAction,
  CustomState,
  MotionPose,
  Rgb,
  ShapeOptions,
  StateOptions,
} from "../../packages/core/src/index.js";
import { flat, matrix, plush, sticker } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";

test("custom definitions use the declared flags, callbacks and mutually exclusive shape sources", () => {
  expectTypeOf({ radius: () => 1, radii: [1] }).not.toMatchTypeOf<ShapeOptions>();
  expectTypeOf({ path: "", radii: [1] }).not.toMatchTypeOf<ShapeOptions>();
  expectTypeOf<{ radii: number[]; viewBox: [0, 0, 2, 2] }>().not.toMatchTypeOf<ShapeOptions>();
  expectTypeOf({}).not.toMatchTypeOf<ShapeOptions>();
  expectTypeOf({ duration: 1 }).not.toMatchTypeOf<ActionOptions | StateOptions>();
  expectTypeOf<CustomState>().not.toMatchTypeOf<CustomAction>();
  expectTypeOf<ActionOptions["direction"]>().toEqualTypeOf<"same" | "opposite" | undefined>();
  expectTypeOf<MotionPose["eye"]>().parameter(0).toEqualTypeOf<"left" | "right" | "both">();
});

test("a color is a preset or a complete pair", () => {
  expectTypeOf<{ body: "#000000"; eyes: "#ffffff" }>().toMatchTypeOf<ColorValue>();
  expectTypeOf<{ body: "#000000" }>().not.toMatchTypeOf<ColorValue>();
  expectTypeOf<"#000000">().not.toMatchTypeOf<ColorValue>();
});

test("every material receives custom colors unchanged as read-only RGB triples", () => {
  const color = { body: "#000000", eyes: "#00ff00" } as const;
  for (const material of [flat, plush, sticker, matrix]) {
    const { colors } = resolveOptions({ material, color }).scene;
    expectTypeOf(colors.body).toEqualTypeOf<Rgb>();
    expect(colors).toEqual({ body: [0, 0, 0], eyes: [0, 1, 0] });
  }
});

test("switching materials tunes a preset to the new finish", () => {
  const initial = resolveOptions({ material: flat, color: "blue" });
  const { body, eyes } = initial.scene.colors;
  expect(eyes).toEqual([1, 1, 1]);

  const printed = resolveOptions({ material: sticker, color: "blue" }, initial).scene.colors;
  expect(printed.body).toEqual(body);
  expect(printed.eyes).not.toEqual(eyes);

  const lit = resolveOptions({ material: matrix, color: "blue" }, initial).scene.colors;
  expect(Math.max(...lit.eyes)).toBe(lit.eyes[2]);
  expect(resolveOptions({ material: flat, color: "blue" }).scene.colors).toEqual({ body, eyes });
});

test("colors compare by value, including an object changed in place", () => {
  const color: { body: `#${string}`; eyes: `#${string}` } = { body: "#123456", eyes: "#ffffff" };
  const initial = resolveOptions({ material: flat, color });
  const equal = resolveOptions({ material: flat, color: { ...color } }, initial);
  expect(equal.scene).toBe(initial.scene);

  color.eyes = "#000000";
  const changed = resolveOptions({ material: flat, color }, equal);
  expect(changed.scene.colors.eyes).toEqual([0, 0, 0]);
});

test("a hex prefix alone does not guarantee six hexadecimal digits", () => {
  for (const color of [
    { body: "#123", eyes: "#ffffff" },
    { body: "#123456", eyes: "#zzzzzz" },
    { body: "#abcdef0", eyes: "#ffffff" },
  ] as const) {
    expect(() => resolveOptions({ material: flat, color })).toThrow(TypeError);
  }
});

test("shape profiles need a nonempty array of finite nonnegative radii and some area", () => {
  for (const radii of [[], [0, 0], [1, -1], [NaN], [Infinity]]) {
    expect(() => defineShape({ radii })).toThrow(RangeError);
  }
  for (const safeRadii of [[], [-1]]) {
    expect(() => defineShape({ radii: [1], safeRadii })).toThrow(RangeError);
  }
});

test.each([300, 512, 700, 1024])("one invalid radius among %i samples is rejected", (count) => {
  for (const invalid of [-0.1, -1, NaN, Infinity]) {
    const radii = Array.from({ length: count }, (_, i) => (i === 1 ? invalid : 1));
    expect(() => defineShape({ radii })).toThrow(RangeError);
  }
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

test("the frame limit must be a positive, finite rate", () => {
  for (const maxFps of [0, -1, NaN, Infinity]) {
    expect(() => resolveOptions({ material: flat, maxFps })).toThrow(RangeError);
  }
  expect(resolveOptions({ material: flat }).maxFps).toBeUndefined();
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
