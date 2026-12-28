import { expect, test } from "vitest";

import { APPEARANCE_DURATION } from "../../packages/core/src/constants.js";
import { createEngine, defineShape } from "../../packages/core/src/index.js";

test("a hop lifts the avatar and returns to the running idle loop", () => {
  const idle = createEngine();
  const avatar = createEngine();
  avatar.play("hop", 0);

  expect(avatar.sample(0.4).transform.y).toBeLessThan(idle.sample(0.4).transform.y);
  expect(avatar.sample(1)).toEqual(idle.sample(1));
});

test("sleep ignores gestures", () => {
  const sleeping = createEngine({ state: "sleep" });
  const avatar = createEngine({ state: "sleep" });
  avatar.play("hop", 0);

  expect(avatar.sample(0.4)).toEqual(sleeping.sample(0.4));
});

test("interrupting a shape transition preserves the visible outline", () => {
  const avatar = createEngine();
  const small = defineShape({ radii: [0.5] });
  const target = defineShape({ radii: [1, 0.8, 1, 0.8] });
  const time = APPEARANCE_DURATION / 2;
  avatar.setShape(small, 0);
  const halfway = avatar.sample(time).body.radii;

  expect(halfway[0]).toBeCloseTo(0.75);
  avatar.setShape(target, time);
  expect(avatar.sample(time).body.radii).toEqual(halfway);
  expect(avatar.sample(1).body.radii).toEqual(target.radii);
});

test("invalid radii are rejected before they reach the renderer", () => {
  expect(() => defineShape({ radii: [1, -1] })).toThrow(RangeError);
  expect(() => defineShape({ radii: [NaN] })).toThrow(RangeError);
});
