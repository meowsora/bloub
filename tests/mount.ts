import { expect, onTestFinished, vi } from "vitest";

import { mountAvatar } from "../packages/core/src/player/index.js";
import type { AvatarOptions } from "../packages/core/src/player/index.js";

async function mount(options: AvatarOptions) {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const onRenderStatus = vi.fn(options.onRenderStatus);
  const onMaterialError = vi.fn(options.onMaterialError);
  const avatar = mountAvatar(canvas, {
    size: 128,
    paused: true,
    ...options,
    onRenderStatus,
    onMaterialError,
  });

  onTestFinished(() => {
    avatar.destroy();
    canvas.remove();
  });

  await expect.poll(() => onRenderStatus.mock.lastCall?.[0], { timeout: 4000 }).toBe("ready");
  expect(onMaterialError).not.toHaveBeenCalled();
  return avatar;
}

export { mount };
