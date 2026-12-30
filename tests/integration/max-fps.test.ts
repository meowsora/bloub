import { expect, onTestFinished, test, vi } from "vitest";

import { defineAction } from "../../packages/core/src/index.js";
import { defineMaterial, mountAvatar } from "../../packages/core/src/player/index.js";
import type { AvatarOptions, DrawInput } from "../../packages/core/src/player/index.js";

/** Mount a playing avatar on a display clock advanced by hand, right after its first draw. */
async function mountPaced(maxFps: number) {
  const callbacks = new Map<number, FrameRequestCallback>();
  let id = 0;
  let nowMs = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => callbacks.delete(handle));

  function step(ms: number) {
    nowMs += ms;
    const pending = Array.from(callbacks.values());
    callbacks.clear();
    pending.forEach((callback) => callback(nowMs));
  }

  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const draw = vi.fn<(input: DrawInput) => void>();
  const options: AvatarOptions = { material: defineMaterial({ draw }), size: 64, maxFps };
  const avatar = mountAvatar(canvas, options);
  onTestFinished(() => {
    avatar.destroy();
    canvas.remove();
    vi.unstubAllGlobals();
  });

  await expect.poll(() => (step(0), draw.mock.calls.length)).toBeGreaterThan(0);
  draw.mockClear();
  return { avatar, draw, options, step };
}

test("a frame limit skips draws without slowing playback", async () => {
  const { draw, step } = await mountPaced(10);
  for (let i = 0; i < 50; i++) {
    step(20);
  }
  expect(draw).toHaveBeenCalledTimes(10);
  const times = draw.mock.calls.map(([input]) => input.time);
  times.forEach((time, i) => expect(time).toBeCloseTo((i + 1) / 10));
});

test("an action played between draws starts on the next one", async () => {
  const { avatar, draw, step } = await mountPaced(10);
  const pose = vi.fn();
  avatar.play(defineAction({ duration: 1, pose }));

  step(40);
  expect(pose).not.toHaveBeenCalled();
  step(60);
  expect(draw).toHaveBeenCalledTimes(1);
  expect(pose.mock.calls[0]![0]).toBe(0);
});

test("a frame limit never delays resizing, replaying, pausing or resuming", async () => {
  const { avatar, draw, options, step } = await mountPaced(1);
  const changes = [
    () => avatar.update({ ...options, size: 96 }),
    () => avatar.replay(),
    () => avatar.update({ ...options, size: 96, paused: true }),
    () => avatar.update({ ...options, size: 96 }),
  ];
  for (const change of changes) {
    step(16);
    expect(draw).not.toHaveBeenCalled();
    change();
    step(16);
    expect(draw).toHaveBeenCalledTimes(1);
    draw.mockClear();
  }
});

test("clearing the limit draws every display frame again", async () => {
  const { avatar, draw, options, step } = await mountPaced(1);
  avatar.update({ ...options, maxFps: undefined });
  for (let i = 0; i < 5; i++) {
    step(16);
  }
  expect(draw).toHaveBeenCalledTimes(5);
});
