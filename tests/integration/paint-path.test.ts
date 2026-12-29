import { expect, test, vi } from "vitest";

import { defineShape } from "../../packages/core/src/index.js";
import { defineMaterial } from "../../packages/core/src/player/index.js";
import type { BodyInput } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

async function sample(draw: (input: BodyInput) => void) {
  let pixelAt: (x: number, y: number) => number[];
  const material = defineMaterial({
    create({ gl }) {
      return {
        drawBody(input) {
          draw(input);
          const { transform } = input.frame;
          const { scaleX, scaleY, roll } = transform;
          const { drawingBufferWidth, drawingBufferHeight } = gl;
          const rgba = new Uint8Array(drawingBufferWidth * drawingBufferHeight * 4);
          gl.readPixels(
            0,
            0,
            drawingBufferWidth,
            drawingBufferHeight,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            rgba,
          );
          pixelAt = (x, y) => {
            const dx = (x * scaleX) / 100;
            const dy = (y * scaleY) / 100;
            const u = transform.x + dx * Math.cos(roll) - dy * Math.sin(roll);
            const v = transform.y + dx * Math.sin(roll) + dy * Math.cos(roll);
            const col = Math.floor(drawingBufferWidth / 2 + u / input.pixel);
            const row = Math.floor(drawingBufferHeight / 2 - v / input.pixel);
            const offset = (row * drawingBufferWidth + col) * 4;
            return Array.from(rgba.subarray(offset, offset + 4));
          };
        },
      };
    },
  });
  await mount({ material, size: 256, shape: defineShape({ radii: [0.8] }), state: "think" });
  return pixelAt!;
}

test("a fill closes implicitly but an open stroke leaves the last edge unpainted", async () => {
  const pixelAt = await sample(({ paint }) => {
    const triangle = "M -35 -25 L 35 -25 L 35 25";
    const style = { fill: "#00ff00", stroke: [1, 0, 0], strokeWidth: 8 } as const;
    paint.path(triangle, { ...style, y: -40 });
    paint.path(triangle + " Z", { ...style, y: 40 });
  });
  expect(pixelAt(15, -50)).toEqual([0, 255, 0, 255]);
  expect(pixelAt(35, -40)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(0, -40)[0]).toBe(0);
  expect(pixelAt(0, 40)).toEqual([255, 0, 0, 255]);
});

test("a clipped stripe follows the body and the next mirrored stroke can extend beyond it", async () => {
  const pixelAt = await sample(({ paint }) => {
    paint.body([0, 0, 1]);
    paint.path("M 40 -15 L 120 -15 L 120 15 L 40 15 Z", { fill: "#ff0000", clip: "body" });
    paint.path(
      [
        [40, 0],
        [120, 0],
      ],
      { scaleX: -1, stroke: "#00ff00", strokeWidth: 10 },
    );
    paint.eyes([1, 1, 1]);
  });
  expect(pixelAt(0, 55)).toEqual([0, 0, 255, 255]);
  expect(pixelAt(65, 0)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(100, 0)).toEqual([0, 0, 0, 0]);
  expect(pixelAt(-100, 0)).toEqual([0, 255, 0, 255]);
});

test("a bad path reports a draw error and restores the previous material", async () => {
  const drawBody = vi.fn();
  const avatar = await mount({ material: defineMaterial({ create: () => ({ drawBody }) }) });
  const onMaterialError = vi.fn();
  const material = defineMaterial({
    create: () => ({
      drawBody({ paint }) {
        paint.path("M0 0 C 1", { stroke: "#000000" });
      },
    }),
  });
  drawBody.mockClear();
  avatar.update({ material, onMaterialError, paused: true });
  await expect.poll(() => onMaterialError.mock.lastCall?.[0].phase).toBe("draw");
  expect(drawBody).toHaveBeenCalledTimes(1);
});
