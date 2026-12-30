import { expect, test } from "vitest";

import { flat } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";
import { createSampler } from "../../packages/core/src/player/sampler.js";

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
