import { expect, test, vi } from "vitest";

import { defineMaterial } from "../../packages/core/src/player/index.js";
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
