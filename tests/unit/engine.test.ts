import { expect, test } from "vitest";

import { APPEARANCE_DURATION } from "../../packages/core/src/constants.js";
import {
  createEngine,
  defineAction,
  defineExpression,
  defineShape,
  defineState,
} from "../../packages/core/src/index.js";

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

test("an interrupted outline is shared while holding the same pose", () => {
  const avatar = createEngine();
  const control = createEngine();
  const small = defineShape({ radii: [0.5] });
  const large = defineShape({ radii: [1] });
  const step = APPEARANCE_DURATION / 2;
  avatar.setShape(small, 0);
  control.setShape(small, 0);

  for (const [index, target] of [large, small].entries()) {
    const time = (index + 1) * step;
    avatar.setShape(target, time);
    control.setShape(target, time);
    const outline = avatar.sample(time).body.radii;

    expect(avatar.sample(time).body.radii).toBe(outline);
    expect(avatar.sample(time + step)).toEqual(control.sample(time + step));
  }
});

test("a state change during a hop blends from the visible pose into the new loop", () => {
  const avatar = createEngine();
  avatar.play("hop", 0);
  const airborne = avatar.sample(0.4);

  avatar.setState("think", 0.4);
  expect(avatar.sample(0.4)).toEqual(airborne);
  const thinking = createEngine({ state: "think", now: 0.4 });
  expect(avatar.sample(0.8)).toEqual(thinking.sample(0.8));
});

test("replacing a gesture starts at the visible pose and takes over before the first gesture ends", () => {
  const avatar = createEngine();
  avatar.play("hop", 0);
  const airborne = avatar.sample(0.4);
  avatar.play("nod", 0.4);

  expect(avatar.sample(0.4)).toEqual(airborne);
  const nodding = createEngine();
  nodding.play("nod", 0.4);
  expect(avatar.sample(0.7)).toEqual(nodding.sample(0.7));
});

test("a running gesture keeps its original duration when the expression changes", () => {
  const avatar = createEngine();
  const idle = createEngine();
  const face = defineExpression({ motion: { durationScale: 2 } });
  avatar.play("hop", 0);
  avatar.setExpression(face, 0.1);
  idle.setExpression(face, 0.1);

  expect(avatar.sample(0.4).transform.y).toBeLessThan(idle.sample(0.4).transform.y);
  expect(avatar.sample(1)).toEqual(idle.sample(1));
  avatar.play("hop", 1);
  expect(avatar.sample(2).transform.y).toBeLessThan(idle.sample(2).transform.y);
});

test("move merges partial offsets and ignores unrelated metadata", () => {
  const step = { x: 0.1, label: "idle" };
  const state = defineState({
    duration: 1,
    pose(_, p) {
      p.move(step);
      p.move({ y: 0.05 });
    },
  });
  const { transform } = createEngine({ state }).sample(0);
  expect(transform.x).toBeCloseTo(step.x);
  expect(transform.y).toBeCloseTo(0.05);
});

test("a custom action keeps its chosen side as the gaze moves", () => {
  const avatar = createEngine();
  const gesture = defineAction({
    duration: 1,
    takeover: 1,
    pose(_, p) {
      p.move({ x: p.direction * 0.2 });
    },
  });

  avatar.play(gesture, 0, "left");
  avatar.setLook({ mix: 1, yaw: 30 });
  expect(avatar.sample(0.5).transform.x).toBeLessThan(0);
  avatar.play(gesture, 1, "right");
  expect(avatar.sample(1.5).transform.x).toBeGreaterThan(0);
});
