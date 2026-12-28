import { expect, test, vi } from "vitest";

import { renderAvatar } from "../../site/src/features/playground/export/render.js";
import type { ExportOptions } from "../../site/src/features/playground/export/render.js";

const options: ExportOptions = {
  settings: {
    shape: "cloud",
    material: "flat",
    color: "blue",
    expression: "natural",
    state: "idle",
    size: 320,
    view: "center",
    brush: true,
    follow: true,
    level: undefined,
  },
  theme: "light",
  size: 128,
  format: "webp",
  animation: "laugh",
  direction: undefined,
};

test("exports a transparent gesture loop and keeps its timing when merging identical frames", async () => {
  const progress = vi.fn();
  const file = await renderAvatar(options, new AbortController().signal, progress);
  expect(file.type).toBe("image/webp");
  expect(progress).toHaveBeenLastCalledWith(100);
  const decoder = new ImageDecoder({ data: await file.arrayBuffer(), type: file.type });
  try {
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack!;
    expect(track.animated).toBe(true);
    expect(track.repetitionCount).toBe(Infinity);
    expect(track.frameCount).toBeGreaterThan(1);
    expect(track.frameCount).toBeLessThan(progress.mock.calls.length);
    const canvas = new OffscreenCanvas(128, 128);
    const ctx = canvas.getContext("2d")!;
    const { image } = await decoder.decode({ frameIndex: 0 });
    ctx.drawImage(image, 0, 0);
    expect(image.displayWidth).toBe(128);
    expect(image.displayHeight).toBe(128);
    expect(ctx.getImageData(0, 0, 1, 1).data[3]).toBe(0);
    expect(ctx.getImageData(64, 64, 1, 1).data[3]).toBe(255);
    image.close();

    const last = await decoder.decode({ frameIndex: track.frameCount - 1 });
    expect(last.image.timestamp + last.image.duration!).toBe(2_050_000);
    last.image.close();
  } finally {
    decoder.close();
  }
});

test.each(["flat", "plush", "sticker", "matrix"] as const)(
  "saves a transparent %s poster at the requested resolution",
  async (material) => {
    const settings = { ...options.settings, material, state: "sleep" } as const;
    const file = await renderAvatar(
      { ...options, settings, animation: "state", size: 256, format: "png" },
      new AbortController().signal,
      vi.fn(),
    );
    expect(file.type).toBe("image/png");
    const image = await createImageBitmap(file);
    expect([image.width, image.height]).toEqual([256, 256]);
    const context = new OffscreenCanvas(256, 256).getContext("2d")!;
    context.drawImage(image, 0, 0);
    image.close();
    expect(context.getImageData(0, 0, 1, 1).data[3]).toBe(0);
    expect(context.getImageData(128, 128, 1, 1).data[3]).toBe(255);
  },
);

test("stops rendering on cancellation and can export a new state", async () => {
  const controller = new AbortController();
  const stop = vi.fn(() => controller.abort());
  await expect(renderAvatar(options, controller.signal, stop)).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(stop).toHaveBeenCalledTimes(1);

  const progress = vi.fn();
  const settings = { ...options.settings, state: "work" } as const;
  const file = await renderAvatar(
    { ...options, settings, animation: "state" },
    new AbortController().signal,
    progress,
  );
  expect(progress).toHaveBeenCalledTimes(77);
  const image = await createImageBitmap(file);
  expect(image.width).toBe(128);
  image.close();
});

test("rejects the browser's PNG fallback for a WebP request", async () => {
  const encoder = vi
    .spyOn(HTMLCanvasElement.prototype, "toBlob")
    .mockImplementationOnce((callback) => {
      callback(new Blob([], { type: "image/png" }));
    });
  try {
    await expect(
      renderAvatar(options, new AbortController().signal, vi.fn()),
    ).rejects.toMatchObject({ name: "NotSupportedError" });
    expect(encoder).toHaveBeenCalledTimes(1);
  } finally {
    encoder.mockRestore();
  }
});
