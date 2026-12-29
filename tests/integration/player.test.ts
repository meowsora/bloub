import { expect, test, vi } from "vitest";

import { defineMaterial, mountAvatar } from "../../packages/core/src/player/index.js";
import type { BodyInput, RenderStatus } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test("destroy releases the material and its resources exactly once", async () => {
  const release = vi.fn();
  const dispose = vi.fn();
  const material = defineMaterial({
    create: () => ({ drawBody: vi.fn(), release, dispose }),
  });
  const avatar = await mount({ material });

  avatar.destroy();
  avatar.destroy();

  expect(release).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
});

test("invalid updates leave the current player and size intact", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ size: 80, material });

  expect(() => avatar.update({ size: 120, level: -1 })).toThrow(RangeError);
  expect(avatar.canvas.style.width).toBe("80px");
  avatar.replay();
  await expect.poll(() => drawBody.mock.calls.length).toBe(2);
  expect(drawBody.mock.lastCall![0].size).toBe(80);
});

test("updates inside a draw apply on the next frame", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, size: 64 });
  let widthDuringDraw: number | undefined;
  drawBody.mockImplementationOnce(() => {
    avatar.update({ material, size: 128, paused: true });
    widthDuringDraw = avatar.canvas.width;
  });
  avatar.update({ material, size: 96, paused: true });

  await expect.poll(() => drawBody.mock.lastCall?.[0].size).toBe(128);
  expect(widthDuringDraw).toBe(Math.round(96 * devicePixelRatio));
  expect(drawBody.mock.calls.map(([input]) => input.size)).toEqual([64, 96, 128]);
});

test("a paused player resumes from its held time and replay resets its clock", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, paused: false });
  await expect.poll(() => drawBody.mock.lastCall?.[0].clock).toBeGreaterThan(0);

  avatar.update({ material, paused: true });
  await expect.poll(() => drawBody.mock.lastCall?.[0].still).toBe(true);
  const held = drawBody.mock.lastCall![0];
  drawBody.mockClear();
  avatar.update({ material, paused: false });
  await expect.poll(() => drawBody.mock.calls.length).toBeGreaterThan(1);
  expect(drawBody.mock.calls[0]![0].clock).toBe(held.clock);

  avatar.update({ material, paused: true });
  avatar.replay();
  await expect.poll(() => drawBody.mock.lastCall?.[0].clock).toBe(0);
  expect(drawBody.mock.lastCall![0].instance).not.toBe(held.instance);
});

test("the player reports unavailable when the canvas already has a 2D context", async () => {
  const canvas = document.createElement("canvas");
  canvas.getContext("2d");
  const onRenderStatus = vi.fn();
  const avatar = mountAvatar(canvas, { onRenderStatus });
  await Promise.resolve();
  expect(onRenderStatus.mock.lastCall?.[0]).toBe("unavailable");
  avatar.destroy();
});

test("a restored WebGL context recreates resources and redraws the paused avatar", async () => {
  const statuses: RenderStatus[] = [];
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const contexts: WebGL2RenderingContext[] = [];
  const material = defineMaterial({
    create({ gl }) {
      contexts.push(gl);
      return { drawBody };
    },
  });
  await mount({ material, onRenderStatus: (status) => statuses.push(status) });
  const extension = contexts[0]!.getExtension("WEBGL_lose_context")!;
  const before = drawBody.mock.lastCall![0].instance;

  extension.loseContext();
  await expect.poll(() => statuses).toEqual(["ready", "lost"]);
  extension.restoreContext();
  await expect.poll(() => statuses, { timeout: 4000 }).toEqual(["ready", "lost", "ready"]);
  expect(contexts).toHaveLength(2);
  expect(drawBody.mock.lastCall![0].instance).not.toBe(before);
});

test("a touch that begins and ends between frames reaches the material exactly once", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ contact: true, create: () => ({ drawBody }) });
  const { canvas } = await mount({ material, paused: false, size: 100 });
  const { left, top } = canvas.getBoundingClientRect();
  const touch = { pointerType: "touch", isPrimary: true, clientX: left + 50, clientY: top + 50 };

  drawBody.mockClear();
  canvas.dispatchEvent(new PointerEvent("pointerdown", { ...touch, buttons: 1 }));
  canvas.dispatchEvent(new PointerEvent("pointerup", touch));

  await expect.poll(() => drawBody.mock.calls.length).toBeGreaterThan(1);
  expect(drawBody.mock.calls[0]![0].contact).toEqual({ x: 0, y: 0, pressed: true });
  expect(drawBody.mock.calls[1]![0].contact).toBeNull();
});

test("maxFps limits redraws while playing without slowing or delaying anything else", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, paused: false, maxFps: 10 });
  drawBody.mockClear();
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const clocks = drawBody.mock.calls.map(([input]) => input.clock);
  expect(clocks.length).toBeGreaterThan(5);
  expect(clocks.length).toBeLessThanOrEqual(11);
  expect(clocks.at(-1)! - clocks[0]!).toBeGreaterThan(0.5);
  expect(() => avatar.update({ material, maxFps: 0 })).toThrow(RangeError);

  avatar.update({ material, size: 96, paused: true, maxFps: 0.1 });
  await expect.poll(() => drawBody.mock.lastCall?.[0].size, { timeout: 500 }).toBe(96);
});

test("only playing plush reserves single-finger drags and keeps pinch zoom", async () => {
  const avatar = await mount({ material: "plush", paused: false });
  const { style } = avatar.canvas;
  expect(style.touchAction).toBe("pinch-zoom");

  avatar.update({ material: "plush", paused: true });
  expect(style.touchAction).toBe("");
  avatar.update({ material: "plush" });
  expect(style.touchAction).toBe("pinch-zoom");

  const material = defineMaterial({ contact: true, drawBody: vi.fn() });
  avatar.update({ material });
  expect(style.touchAction).toBe("");
  avatar.update({ material: "plush" });
  expect(style.touchAction).toBe("pinch-zoom");
  avatar.destroy();
  expect(style.touchAction).toBe("");
});

test("plush respects the canvas owner's touch policy", async () => {
  const avatar = await mount({ material: "plush" });
  const { style } = avatar.canvas;
  style.touchAction = "pan-y";
  avatar.update({ material: "plush" });
  expect(style.touchAction).toBe("pan-y");
  avatar.destroy();
  expect(style.touchAction).toBe("pan-y");
});
