import { expect, test, vi } from "vitest";

import { defineColor, defineExpression } from "../../packages/core/src/index.js";
import { defineMaterial, flat, mountAvatar, plush } from "../../packages/core/src/player/index.js";
import type { DrawInput, RenderStatus } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test("destroy releases the material and its resources exactly once", async () => {
  const release = vi.fn();
  const dispose = vi.fn();
  const material = defineMaterial({
    create: () => ({ draw: vi.fn(), release, dispose }),
  });
  const avatar = await mount({ material });

  avatar.destroy();
  avatar.destroy();

  expect(release).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
});

test("destroying the player in a status callback releases it before the callback returns", async () => {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const release = vi.fn();
  const material = defineMaterial({ create: () => ({ draw: vi.fn(), release }) });
  let released = 0;
  const onRenderStatus = vi.fn(() => {
    avatar.destroy();
    released = release.mock.calls.length;
  });
  const avatar = mountAvatar(canvas, { material, size: 64, onRenderStatus });
  await expect.poll(() => onRenderStatus).toHaveBeenCalledTimes(1);
  expect(released).toBe(1);

  avatar.update({ material, size: 128 });
  expect(canvas.style.width).toBe("64px");
  canvas.remove();
});

test("invalid updates leave the current player and size intact", async () => {
  const draw = vi.fn<(input: DrawInput) => void>();
  const material = defineMaterial({ create: () => ({ draw }) });
  const avatar = await mount({ size: 80, material });

  expect(() => avatar.update({ material, size: 120, level: -1 })).toThrow(RangeError);
  expect(avatar.canvas.style.width).toBe("80px");
  avatar.replay();
  await expect.poll(() => draw.mock.calls.length).toBe(2);
  expect(draw.mock.lastCall![0].size).toBe(80);
});

test("a paused player redraws for new expression and color references", async () => {
  const draw = vi.fn();
  const material = defineMaterial({ create: () => ({ draw }) });
  const props = {
    material,
    size: 128,
    paused: true,
    expression: defineExpression({}),
    color: defineColor({ body: "#123456" }),
  };
  const avatar = await mount(props);
  avatar.update({ ...props, level: 0.5 });
  await new Promise(requestAnimationFrame);
  expect(draw).toHaveBeenCalledTimes(1);

  props.expression = defineExpression({});
  avatar.update(props);
  await expect.poll(() => draw.mock.calls.length).toBe(2);
  props.color = defineColor({ body: "#123456" });
  avatar.update(props);
  await expect.poll(() => draw.mock.calls.length).toBe(3);
});

test("updates inside a draw apply on the next frame", async () => {
  const draw = vi.fn<(input: DrawInput) => void>();
  const material = defineMaterial({ create: () => ({ draw }) });
  const avatar = await mount({ material, size: 64 });
  let widthDuringDraw: number | undefined;
  draw.mockImplementationOnce(() => {
    avatar.update({ material, size: 128, paused: true });
    widthDuringDraw = avatar.canvas.width;
  });
  avatar.update({ material, size: 96, paused: true });

  await expect.poll(() => draw.mock.lastCall?.[0].size).toBe(128);
  expect(widthDuringDraw).toBe(Math.round(96 * devicePixelRatio));
  expect(draw.mock.calls.map(([input]) => input.size)).toEqual([64, 96, 128]);
});

test("a paused player resumes from its held time and replay resets its clock", async () => {
  const draw = vi.fn<(input: DrawInput) => void>();
  const material = defineMaterial({ create: () => ({ draw }) });
  const avatar = await mount({ material, paused: false });
  await expect.poll(() => draw.mock.lastCall?.[0].time).toBeGreaterThan(0);

  avatar.update({ material, paused: true });
  await expect.poll(() => draw.mock.lastCall?.[0].paused).toBe(true);
  const held = draw.mock.lastCall![0];
  draw.mockClear();
  avatar.update({ material, paused: false });
  await expect.poll(() => draw.mock.calls.length).toBeGreaterThan(1);
  expect(draw.mock.calls[0]![0].time).toBe(held.time);

  avatar.update({ material, paused: true });
  avatar.replay();
  await expect.poll(() => draw.mock.lastCall?.[0].time).toBe(0);
  expect(draw.mock.lastCall![0].instance).not.toBe(held.instance);
});

test.each(["2d", "webgl2"])(
  "the player reports unavailable when the canvas already has a %s context",
  async (type) => {
    const canvas = document.createElement("canvas");
    canvas.getContext(type);
    const onRenderStatus = vi.fn();
    const avatar = mountAvatar(canvas, { material: flat, onRenderStatus });
    await Promise.resolve();
    expect(onRenderStatus).toHaveBeenCalledExactlyOnceWith("unavailable", expect.any(Error));
    avatar.destroy();
  },
);

test("an unavailable player only tracks the pending status callback", async () => {
  const canvas = document.createElement("canvas");
  canvas.getContext("2d");
  const first = vi.fn();
  const latest = vi.fn();
  const avatar = mountAvatar(canvas, { material: flat, onRenderStatus: first });
  const read = vi.fn(() => [1]);
  avatar.update({
    material: flat,
    onRenderStatus: latest,
    shape: {
      zoom: 1,
      shiftY: 0,
      get radii() {
        return read();
      },
    },
  });
  await Promise.resolve();
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledExactlyOnceWith("unavailable", expect.any(Error));
  expect(read).not.toHaveBeenCalled();
  avatar.destroy();
});

test("a restored WebGL context recreates resources and redraws the paused avatar", async () => {
  const statuses: RenderStatus[] = [];
  const draw = vi.fn<(input: DrawInput) => void>();
  const contexts: WebGL2RenderingContext[] = [];
  const material = defineMaterial({
    create({ gl }) {
      contexts.push(gl);
      return { draw };
    },
  });
  await mount({ material, onRenderStatus: (status) => statuses.push(status) });
  const extension = contexts[0]!.getExtension("WEBGL_lose_context")!;
  const before = draw.mock.lastCall![0].instance;

  extension.loseContext();
  await expect.poll(() => statuses).toEqual(["ready", "lost"]);
  extension.restoreContext();
  await expect.poll(() => statuses, { timeout: 4000 }).toEqual(["ready", "lost", "ready"]);
  expect(contexts).toHaveLength(2);
  expect(draw.mock.lastCall![0].instance).not.toBe(before);
});

test("a touch that begins and ends between frames reaches the material exactly once", async () => {
  const draw = vi.fn<(input: DrawInput) => void>();
  const material = defineMaterial({ contact: true, create: () => ({ draw }) });
  const { canvas } = await mount({ material, paused: false, size: 100 });
  const { left, top } = canvas.getBoundingClientRect();
  const touch = { pointerType: "touch", isPrimary: true, clientX: left + 50, clientY: top + 50 };

  draw.mockClear();
  canvas.dispatchEvent(new PointerEvent("pointerdown", { ...touch, buttons: 1 }));
  canvas.dispatchEvent(new PointerEvent("pointerup", touch));

  await expect.poll(() => draw.mock.calls.length).toBeGreaterThan(1);
  expect(draw.mock.calls[0]![0].contact).toEqual({ x: 0, y: 0, pressed: true });
  expect(draw.mock.calls[1]![0].contact).toBeNull();
});

test("only playing plush reserves single-finger drags and keeps pinch zoom", async () => {
  const avatar = await mount({ material: plush, paused: false });
  const { style } = avatar.canvas;
  expect(style.touchAction).toBe("pinch-zoom");

  avatar.update({ material: plush, paused: true });
  expect(style.touchAction).toBe("");
  avatar.update({ material: plush });
  expect(style.touchAction).toBe("pinch-zoom");

  const material = defineMaterial({ name: "plush", contact: true, draw: vi.fn() });
  avatar.update({ material });
  expect(style.touchAction).toBe("");
  avatar.update({ material: plush });
  expect(style.touchAction).toBe("pinch-zoom");
  avatar.destroy();
  expect(style.touchAction).toBe("");
});

test("plush respects the canvas owner's touch policy", async () => {
  const avatar = await mount({ material: plush });
  const { style } = avatar.canvas;
  style.touchAction = "pan-y";
  avatar.update({ material: plush });
  expect(style.touchAction).toBe("pan-y");
  avatar.destroy();
  expect(style.touchAction).toBe("pan-y");
});
