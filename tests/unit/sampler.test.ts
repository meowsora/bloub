import { expect, test, vi } from "vitest";

import { defineExpression, defineShape, defineState } from "../../packages/core/src/index.js";
import { flat } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";
import { createSampler } from "../../packages/core/src/player/sampler.js";

test("playback inputs reuse the scene while appearance changes invalidate only their targets", () => {
  const shape = defineShape({ radii: [1], color: "#abcdef" });
  const props = { material: flat, shape, view: { yaw: 12 }, expression: defineExpression({}) };
  const initial = resolveOptions(props);
  const next = resolveOptions(
    {
      ...props,
      level: 0.4,
      speech: { time: 1, accents: [] },
      follow: true,
      paused: true,
      onRenderStatus: vi.fn(),
    },
    initial,
  );
  expect(next.scene).toBe(initial.scene);

  const resized = resolveOptions({ ...props, size: 120 }, next);
  expect(resized.scene.gaze).toBe(initial.scene.gaze);
  expect(resized.scene.colors).toBe(initial.scene.colors);
  expect(resized.scene.colors.body).toEqual([0xab / 255, 0xcd / 255, 0xef / 255]);
  expect(resolveOptions({ material: flat }, resized).scene.colors.body).toEqual([0, 0, 0]);
});

test("a copied shape keeps its default palette", () => {
  const shape = defineShape({ radii: [1], color: "green" });
  const copy = { ...shape, zoom: 0.9 };
  const initial = resolveOptions({ material: flat, shape });
  const next = resolveOptions({ material: flat, shape: copy }, initial);
  expect(next.scene.shape.zoom).toBe(0.9);
  expect(next.scene.colors).toBe(initial.scene.colors);
});

test("changing view alone moves the gaze without blending the expression again", () => {
  const pose = vi.fn();
  const state = defineState({ duration: 1, pose });
  const props = { material: flat, state, expression: defineExpression({}) };
  const sampler = createSampler();
  const initial = resolveOptions(props);
  sampler.sample(initial, 0, null, undefined);

  const turned = resolveOptions({ ...props, view: { yaw: 20 } }, initial);
  pose.mockClear();
  sampler.sample(turned, 10, null, undefined);
  expect(pose).toHaveBeenCalledTimes(1);

  const changed = resolveOptions(
    { ...props, view: turned.scene.view, expression: defineExpression({}) },
    turned,
  );
  pose.mockClear();
  sampler.sample(changed, 20, null, undefined);
  expect(pose).toHaveBeenCalledTimes(2);
});

test("a backward frame neither rewinds playback nor adds time on recovery", () => {
  const options = resolveOptions({ material: flat });
  const sampler = createSampler();
  const sample = (ms: number) => sampler.sample(options, ms, null, undefined);

  sample(80);
  const held = sample(100);
  expect(sample(99.8)).toEqual(held);
  expect(sampler.clock).toBeCloseTo(0.02, 6);
  sample(120);
  expect(sampler.clock).toBeCloseTo(0.04, 6);
});

test("suspension starts a fresh timestamp baseline without resetting playback", () => {
  const options = resolveOptions({ material: flat });
  const sampler = createSampler();
  sampler.sample(options, 100, null, undefined);
  sampler.sample(options, 120, null, undefined);
  sampler.suspend();
  sampler.sample(options, 10, null, undefined);
  sampler.sample(options, 25, null, undefined);
  expect(sampler.clock).toBeCloseTo(0.035, 6);
});
