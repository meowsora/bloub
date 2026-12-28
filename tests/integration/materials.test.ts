import { expect, test, vi } from "vitest";

import { defineMaterial } from "../../packages/core/src/player/index.js";
import type { BodyInput } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test("a failed material switch redraws the last working material", async () => {
  const drawBody = vi.fn();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material });
  const cause = new Error("Material unavailable");
  const broken = defineMaterial({
    create() {
      throw cause;
    },
  });
  const onMaterialError = vi.fn();
  drawBody.mockClear();
  avatar.update({ material: broken, paused: true, onMaterialError });

  await expect
    .poll(() => onMaterialError)
    .toHaveBeenCalledWith({
      phase: "create",
      material: broken,
      cause,
    });
  expect(drawBody).toHaveBeenCalledTimes(1);
});

test("two avatars share GPU resources but release their own instances independently", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const release = vi.fn();
  const dispose = vi.fn();
  const create = vi.fn(() => ({ drawBody, release, dispose }));
  const material = defineMaterial({ create });
  const first = await mount({ material });
  const second = await mount({ material });

  const left = drawBody.mock.calls[0]![0].instance;
  const right = drawBody.mock.calls[1]![0].instance;
  expect(create).toHaveBeenCalledTimes(1);
  expect(left).not.toBe(right);
  first.destroy();
  expect(release.mock.calls[0]![0]).toBe(left);
  expect(dispose).not.toHaveBeenCalled();

  second.destroy();
  expect(release.mock.calls[1]![0]).toBe(right);
  expect(dispose).toHaveBeenCalledTimes(1);
});

test("changing material parameters reuses the existing instance", async () => {
  const drawBody = vi.fn<(input: BodyInput<{ depth: number }>) => void>();
  const material = defineMaterial({ defaults: { depth: 1 }, create: () => ({ drawBody }) });
  const avatar = await mount({ material });
  const instance = drawBody.mock.lastCall![0].instance;

  avatar.update({ material: material.with({ depth: 2 }), paused: true });
  await expect.poll(() => drawBody.mock.lastCall?.[0].options.depth).toBe(2);
  expect(drawBody.mock.lastCall![0].instance).toBe(instance);
  expect(material.options.depth).toBe(1);
});

test("a failed draw releases partial resources and replay retries the requested material", async () => {
  const cleanup = vi.fn();
  const drawBody = vi.fn().mockImplementationOnce(() => {
    throw new Error("First frame failed");
  });
  const material = defineMaterial({
    create({ onDispose }) {
      onDispose(cleanup);
      return { drawBody };
    },
  });
  const avatar = await mount({ material: "flat" });
  const onMaterialError = vi.fn();
  avatar.update({ material, paused: true, onMaterialError });
  await expect.poll(() => onMaterialError.mock.lastCall?.[0].phase).toBe("draw");
  expect(cleanup).toHaveBeenCalledTimes(1);

  avatar.replay();
  await expect.poll(() => drawBody.mock.calls.length).toBe(2);
  expect(onMaterialError).toHaveBeenCalledTimes(1);
  avatar.destroy();
  expect(cleanup).toHaveBeenCalledTimes(2);
});

test("a late plush import cannot replace a newer material", async () => {
  const drawBody = vi.fn();
  const release = vi.fn();
  const material = defineMaterial({ create: () => ({ drawBody, release }) });
  const avatar = await mount({ material: "flat" });

  avatar.update({ material: "plush", paused: true });
  avatar.update({ material, paused: true });
  await vi.dynamicImportSettled();
  await new Promise(requestAnimationFrame);
  expect(drawBody).toHaveBeenCalledTimes(1);
  expect(release).not.toHaveBeenCalled();
});

test("destroying another avatar during release keeps the device alive through cleanup", async () => {
  const other = await mount({ material: "flat" });
  const cleanup = vi.fn();
  let context: WebGL2RenderingContext | undefined;
  const material = defineMaterial({
    create({ gl, onDispose }) {
      context = gl;
      onDispose(() => cleanup(gl.isContextLost()));
      return {
        drawBody: vi.fn(),
        release: () => other.destroy(),
      };
    },
  });
  const avatar = await mount({ material });

  avatar.destroy();
  avatar.destroy();
  expect(cleanup).toHaveBeenCalledExactlyOnceWith(false);
  expect(context?.isContextLost()).toBe(true);
});
