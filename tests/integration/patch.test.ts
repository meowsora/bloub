import { expect, test, vi } from "vitest";

import { defineMaterial, mountAvatar } from "../../packages/core/src/player/index.js";
import type { AvatarOptions, BodyInput } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test("patch preserves the latest valid settings and undefined clears a field", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, size: 80, color: "#ff0000" });
  const initial = drawBody.mock.lastCall![0];
  avatar.patch({ size: 96 });
  expect(() => avatar.patch({ size: 120, level: -1 })).toThrow(RangeError);
  avatar.patch({ theme: "dark" });
  await expect.poll(() => drawBody.mock.lastCall?.[0].size).toBe(96);
  expect(drawBody.mock.lastCall![0].colors.body).toEqual([1, 0, 0]);
  avatar.patch({ color: undefined });
  await expect.poll(() => drawBody.mock.lastCall?.[0].colors.body).toEqual([1, 1, 1]);
  expect(drawBody.mock.lastCall![0].instance).toBe(initial.instance);
  expect(drawBody.mock.lastCall![0].still).toBe(true);
});

test("patches in one draw compose without changing the current frame", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, size: 64 });
  drawBody.mockImplementationOnce(() => {
    avatar.patch({ size: 96 });
    avatar.patch({ color: "#00ff00" });
    expect(avatar.canvas.style.width).toBe("80px");
  });
  avatar.patch({ size: 80 });
  await expect.poll(() => drawBody.mock.lastCall?.[0].size).toBe(96);
  expect(drawBody.mock.lastCall![0].colors.body).toEqual([0, 1, 0]);
  expect(drawBody.mock.calls.map(([input]) => input.size)).toEqual([64, 80, 96]);
});

test("update replaces the patch base and captures a copy of the caller's options", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ size: 64 });
  avatar.patch({ color: "#ff0000" });
  const options: AvatarOptions = { material, size: 96, paused: true };
  avatar.update(options);
  options.size = 128;
  avatar.patch({ theme: "dark" });
  await expect.poll(() => drawBody.mock.lastCall?.[0].colors.body).toEqual([1, 1, 1]);
  expect(avatar.canvas.style.width).toBe("96px");
  avatar.destroy();
  expect(() => avatar.patch({ size: -1 })).not.toThrow();
});

test("an unavailable player preserves its status callback through a patch", async () => {
  const canvas = document.createElement("canvas");
  canvas.getContext("2d");
  const onRenderStatus = vi.fn();
  const avatar = mountAvatar(canvas, { onRenderStatus });
  avatar.patch({ size: 80 });
  expect(() => avatar.patch({ level: -1 })).toThrow(RangeError);
  await Promise.resolve();
  expect(onRenderStatus.mock.calls.map(([status]) => status)).toEqual(["unavailable"]);
  avatar.destroy();
  expect(() => avatar.patch({ size: -1 })).not.toThrow();
});

test("patching an error listener during a draw keeps the current frame's listener", async () => {
  const avatar = await mount({ material: "flat" });
  const first = vi.fn();
  const next = vi.fn();
  const material = defineMaterial({
    create: () => ({
      drawBody() {
        avatar.patch({ onMaterialError: next });
        throw new Error("Draw failed");
      },
    }),
  });

  avatar.patch({ material, onMaterialError: first });
  await expect.poll(() => first).toHaveBeenCalledOnce();
  expect(next).not.toHaveBeenCalled();

  avatar.replay();
  await expect.poll(() => next).toHaveBeenCalledOnce();
  expect(first).toHaveBeenCalledOnce();
});
