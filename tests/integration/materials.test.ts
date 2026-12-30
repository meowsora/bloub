import { expect, onTestFinished, test, vi } from "vitest";

import { defineAction, defineState } from "../../packages/core/src/index.js";
import { defineMaterial, flat, mountAvatar, plush } from "../../packages/core/src/player/index.js";
import type { BodyInput } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test("a direct draw callback receives the current palette and reuses the avatar instance", async () => {
  const draw = vi.fn();
  const tint = defineMaterial({
    defaults: { strength: 0.5 },
    drawBody({ paint, colors, instance, options }) {
      paint.body(colors.body);
      paint.eyes(colors.eyes);
      draw(instance, options.strength);
    },
  });
  const avatar = await mount({ material: tint });
  const instance = draw.mock.lastCall![0];
  expect(draw).toHaveBeenCalledWith(instance, 0.5);

  avatar.update({ material: tint.with({ strength: 1 }), paused: true });
  await expect.poll(() => draw.mock.lastCall?.[1]).toBe(1);
  expect(draw.mock.lastCall![0]).toBe(instance);
});

test("a failed switch stops rendering and releases both materials", async () => {
  const drawBody = vi.fn();
  const dispose = vi.fn();
  const previous = defineMaterial({ create: () => ({ drawBody, dispose }) });
  const avatar = await mount({ material: previous });
  const cause = new Error("Material unavailable");
  const cleanup = vi.fn();
  const material = defineMaterial({
    create({ onDispose }) {
      onDispose(cleanup);
      throw cause;
    },
  });
  const onMaterialError = vi.fn();
  const onRenderStatus = vi.fn();
  avatar.update({ material, paused: true, onMaterialError, onRenderStatus });

  await expect.poll(() => onRenderStatus).toHaveBeenCalledExactlyOnceWith("error", cause);
  expect(onMaterialError).toHaveBeenCalledExactlyOnceWith({ phase: "create", material, cause });
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(drawBody).toHaveBeenCalledTimes(1);
});

test("a release failure identifies the old material and still runs its cleanup", async () => {
  const cause = new Error("Release failed");
  const dispose = vi.fn();
  const material = defineMaterial({
    create: () => ({
      drawBody: vi.fn(),
      release() {
        throw cause;
      },
      dispose,
    }),
  });
  const avatar = await mount({ material });
  const onMaterialError = vi.fn();
  const onRenderStatus = vi.fn();
  avatar.update({ material: flat, paused: true, onMaterialError, onRenderStatus });

  await expect
    .poll(() => onMaterialError)
    .toHaveBeenCalledExactlyOnceWith({ phase: "release", material, cause });
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(onRenderStatus).not.toHaveBeenCalled();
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

test("paused materials receive the selected state independently of their own options", async () => {
  const drawBody = vi.fn<(input: BodyInput<{ state: string }>) => void>();
  const create = vi.fn(() => ({ drawBody }));
  const material = defineMaterial({ defaults: { state: "blue" }, create });
  const avatar = await mount({ material });
  const initial = drawBody.mock.lastCall![0];
  expect(initial.state).toBe("idle");

  const first = defineState({ name: "waiting", duration: 1, pose: () => undefined });
  const second = defineState({ name: "waiting", duration: 2, pose: () => undefined });
  for (const state of ["think", first, new Proxy(first, {}), second] as const) {
    avatar.update({ material, state, paused: true });
    await expect.poll(() => drawBody.mock.lastCall?.[0].state).toBe(state);
    const input = drawBody.mock.lastCall![0];
    expect(input.options.state).toBe("blue");
    expect(input.instance).toBe(initial.instance);
  }
  expect(create).toHaveBeenCalledTimes(1);
});

test("the first transition frame and an overlapping action use the target state", async () => {
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const material = defineMaterial({ create: () => ({ drawBody }) });
  const avatar = await mount({ material, state: "idle", paused: false });
  const pose = vi.fn();
  drawBody.mockClear();
  avatar.update({ material, state: "work" });
  avatar.play(defineAction({ duration: 1, pose }));

  await expect.poll(() => pose).toHaveBeenCalled();
  await expect.poll(() => drawBody.mock.calls.length).toBeGreaterThan(1);
  for (const [input] of drawBody.mock.calls) {
    expect(input.state).toBe("work");
  }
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
  const avatar = await mount({ material: flat });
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

test("a failed first draw reports an error until a working material is supplied", async () => {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const cause = new Error("First draw failed");
  const material = defineMaterial({
    drawBody() {
      throw cause;
    },
  });
  const onMaterialError = vi.fn();
  const onRenderStatus = vi.fn();
  const avatar = mountAvatar(canvas, { material, paused: true, onMaterialError, onRenderStatus });
  onTestFinished(() => {
    avatar.destroy();
    canvas.remove();
  });

  await expect.poll(() => onRenderStatus).toHaveBeenCalledExactlyOnceWith("error", cause);
  expect(onMaterialError).toHaveBeenCalledExactlyOnceWith({ material, phase: "draw", cause });
  avatar.update({ material: flat, paused: true, onRenderStatus });
  await expect.poll(() => onRenderStatus.mock.lastCall?.[0]).toBe("ready");
});

test("only the last material selected before the next frame is created", async () => {
  const create = vi.fn(() => ({ drawBody: vi.fn() }));
  const drawBody = vi.fn();
  const avatar = await mount({ material: flat });

  avatar.update({ material: defineMaterial({ create }), paused: true });
  avatar.update({ material: defineMaterial({ drawBody }), paused: true });
  await expect.poll(() => drawBody).toHaveBeenCalledTimes(1);
  expect(create).not.toHaveBeenCalled();
});

test("plush fur moves under the pointer and settles with follow off", async () => {
  const options = { material: plush, state: "think", follow: false, size: 96 } as const;
  const brushed = await mount({ ...options, paused: true });
  const control = await mount({ ...options, paused: true });
  const { canvas } = brushed;
  const { left, top } = canvas.getBoundingClientRect();
  const matchesControl = () => canvas.toDataURL() === control.canvas.toDataURL();

  async function move(x: number) {
    const point = { isPrimary: true, pointerType: "mouse", clientX: left + x, clientY: top + 48 };
    canvas.dispatchEvent(new PointerEvent("pointermove", point));
    await new Promise(requestAnimationFrame);
  }

  brushed.update(options);
  control.update(options);
  await move(36);
  expect(matchesControl()).toBe(true);
  await move(54);
  expect(matchesControl()).toBe(false);

  canvas.dispatchEvent(new PointerEvent("pointerleave", { isPrimary: true }));
  await expect.poll(matchesControl, { timeout: 4000 }).toBe(true);
});

test("destroying another avatar during release keeps the device alive through cleanup", async () => {
  const other = await mount({ material: flat });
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

test("shared material resources stay live until all nested releases return", async () => {
  const destroyNext = vi.fn();
  const events: string[] = [];
  const material = defineMaterial({
    create({ gl, onDispose }) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      onDispose(() => {
        gl.deleteBuffer(buffer);
        events.push("cleanup");
      });
      return {
        drawBody: vi.fn(),
        release() {
          destroyNext();
          events.push(gl.isBuffer(buffer) ? "live" : "deleted");
        },
        dispose: () => events.push("dispose"),
      };
    },
  });
  const first = await mount({ material });
  const second = await mount({ material });
  const third = await mount({ material });
  destroyNext.mockImplementationOnce(second.destroy).mockImplementationOnce(third.destroy);

  first.destroy();
  expect(events).toEqual(["live", "live", "live", "dispose", "cleanup"]);
});
