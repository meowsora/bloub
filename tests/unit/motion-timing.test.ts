import { expect, test } from "vitest";

import { createEngine, defineAction, defineState } from "../../packages/core/src/index.js";
import type { MotionPose } from "../../packages/core/src/index.js";

function compare(_progress: number, p: MotionPose) {
  expect(p.wave({})).toBe(p.wave());
  expect(p.wave({ cycles: 3 })).toBe(p.wave(undefined, 3));
  expect(p.wave({ phase: 0.25 })).toBe(p.wave(0.25));
  expect(p.wave({ phase: 0.05, cycles: 2 })).toBe(p.wave(0.05, 2));
  expect(p.bump({ peak: 0.3, release: 0.55 })).toBe(p.bump(0, 0.3, 0.55, 1));
  expect(p.bump({ start: 0.1, peak: 0.4, release: 0.4, end: 0.8 })).toBe(
    p.bump(0.1, 0.4, 0.4, 0.8),
  );
}

test("named and positional calls agree throughout a loop and a gesture", () => {
  const state = defineState({ duration: 1, pose: compare });
  const action = defineAction({ duration: 1, pose: compare });
  const engine = createEngine({ state });
  engine.play(action, 0);
  for (const t of [0, 0.1, 0.25, 0.3, 0.4, 0.55, 0.75, 0.8, 1]) {
    engine.sample(t);
  }
});

test("bump rises, holds and releases at the specified progress points", () => {
  const values: number[] = [];
  const state = defineState({
    duration: 1,
    pose(_t, p) {
      values.push(p.bump({ peak: 0.25, release: 0.5 }));
    },
  });
  const engine = createEngine({ state });
  for (const t of [0, 0.125, 0.25, 0.5, 0.75, 1]) {
    engine.sample(t);
  }
  expect(values).toEqual([0, 0.5, 1, 1, 0.5, 0]);
});

test("invalid named timings fail at the authoring boundary", () => {
  const state = defineState({
    duration: 1,
    pose(_t, p) {
      expect(() => p.bump({ peak: 0, release: 0.5 })).toThrow(RangeError);
      expect(() => p.bump({ peak: 0.6, release: 0.5 })).toThrow(RangeError);
      expect(() => p.bump({ peak: 0.2, release: 1 })).toThrow(RangeError);
      expect(() => p.bump({ peak: 0.2, release: 0.4, end: 2 })).toThrow(RangeError);
      expect(() => p.wave({ cycles: NaN })).toThrow(RangeError);
      expect(() => p.wave({ phase: Infinity })).toThrow(RangeError);
      const typo = { cycles: 2, offset: 1 };
      expect(() => p.wave(typo)).toThrow(TypeError);
    },
  });
  createEngine({ state }).sample(0);
});
