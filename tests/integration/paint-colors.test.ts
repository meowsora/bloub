import { expect, test, vi } from "vitest";

import { defineColor } from "../../packages/core/src/index.js";
import { defineMaterial } from "../../packages/core/src/player/index.js";
import type { Paint } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

const palette = defineColor({
  body: "#ff0000",
  eyes: "#00ff00",
  dark: { body: "#0000ff", eyes: "#ffff00" },
});

function capture(draw: (paint: Paint) => void) {
  const frames: Uint8Array[] = [];
  const material = defineMaterial({
    create({ gl }) {
      return {
        drawBody({ paint }) {
          draw(paint);
          const { drawingBufferWidth, drawingBufferHeight } = gl;
          const pixels = new Uint8Array(drawingBufferWidth * drawingBufferHeight * 4);
          gl.readPixels(
            0,
            0,
            drawingBufferWidth,
            drawingBufferHeight,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels,
          );
          frames.push(pixels);
        },
      };
    },
  });
  return { material, frames };
}

test("default paint tracks both palette roles through a theme change", async () => {
  const { material, frames } = capture((paint) => {
    paint.body();
    paint.eyes();
  });
  const options = { material, size: 96, paused: true, color: palette };
  const avatar = await mount(options);
  const pixels = frames[0]!;
  expect(pixels.some((v, i) => i % 4 === 0 && v === 255)).toBe(true);
  expect(pixels.some((v, i) => i % 4 === 1 && v === 255)).toBe(true);
  avatar.update({ ...options, theme: "dark" });
  await expect.poll(() => frames.length).toBe(2);
  const dark = frames[1]!;
  expect(dark.some((v, i) => i % 4 === 2 && v === 255)).toBe(true);
  expect(dark.some((v, i) => i % 4 === 0 && v === 255 && dark[i + 1] === 255)).toBe(true);
});

test("six-digit hex and RGB produce the same body and eye pixels", async () => {
  const hex = capture((paint) => {
    paint.body("#AcBdD6");
    paint.eyes("#302d34");
  });
  const rgb = capture((paint) => {
    paint.body([172 / 255, 189 / 255, 214 / 255]);
    paint.eyes([48 / 255, 45 / 255, 52 / 255]);
  });
  await mount({ material: hex.material, state: "think" });
  await mount({ material: rgb.material, state: "think" });
  expect(hex.frames[0]).toEqual(rgb.frames[0]);
});

test.each(["body", "eyes"] as const)("invalid %s hex colors report a draw error", async (part) => {
  const avatar = await mount({});
  const onMaterialError = vi.fn();
  const { material } = capture((paint) => paint[part]("#bad"));
  avatar.update({ material, onMaterialError, paused: true });
  await expect.poll(() => onMaterialError.mock.lastCall?.[0].phase).toBe("draw");
  expect(onMaterialError.mock.lastCall![0].cause).toBeInstanceOf(TypeError);
});

test.each([
  { part: "body", color: [0, 1] },
  { part: "eyes", color: [0, NaN, 1] },
  { part: "body", color: [1.1, 0, 0] },
  { part: "eyes", color: [0, 1, -1] },
] as const)(
  "invalid $part RGB $color restores the last working settings",
  async ({ part, color }) => {
    const draws: boolean[] = [];
    const errors: number[] = [];
    const material = defineMaterial({
      defaults: { tinted: false },
      create({ gl }) {
        return {
          drawBody({ paint, colors, options }) {
            draws.push(options.tinted);
            paint[part](options.tinted ? (color as typeof colors.body) : colors[part]);
            errors.push(gl.getError());
          },
        };
      },
    });
    const avatar = await mount({ material });
    const invalid = material.with({ tinted: true });
    const onMaterialError = vi.fn();
    avatar.update({ material: invalid, size: 128, paused: true, onMaterialError });

    await expect
      .poll(() => onMaterialError)
      .toHaveBeenCalledWith({
        phase: "draw",
        material: invalid,
        cause: expect.any(TypeError),
      });
    expect(draws).toEqual([false, true, false]);
    expect(errors).toEqual([0, 0]);
  },
);
