import { render } from "@solidjs/web";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { createSignal } from "solid-js";
import { mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { expect, onTestFinished, test, vi } from "vitest";
import { createApp, h, ref } from "vue";

import { defineMaterial } from "../../packages/core/src/player/index.js";
import type { AvatarOptions, BodyInput } from "../../packages/core/src/player/index.js";

async function react(target: HTMLElement, options: AvatarOptions) {
  const { BloubBot } = await import("../../packages/react/src/index.js");
  const root = createRoot(target);
  const resize = (size = options.size) =>
    root.render(createElement(BloubBot, { ...options, size }));
  resize();
  return { resize, destroy: () => root.unmount() };
}

async function vue(target: HTMLElement, options: AvatarOptions) {
  const { BloubBot } = await import("../../packages/vue/src/index.js");
  const size = ref(options.size);
  const app = createApp(() => h(BloubBot, { ...options, size: size.value }));
  app.mount(target);
  return {
    resize(value: number) {
      size.value = value;
    },
    destroy: () => app.unmount(),
  };
}

async function solid(target: HTMLElement, options: AvatarOptions) {
  const { BloubBot } = await import("../../packages/solid/src/index.js");
  const [size, resize] = createSignal(options.size);
  const destroy = render(
    () =>
      BloubBot({
        ...options,
        get size() {
          return size();
        },
      }),
    target,
  );
  return { resize, destroy };
}

async function svelte(target: HTMLElement, options: AvatarOptions) {
  const { BloubBot } = await import("../../packages/svelte/src/index.js");
  const store = writable(options.size);
  const size = fromStore(store);
  const bot = mount(BloubBot, {
    target,
    props: {
      ...options,
      get size() {
        return size.current;
      },
    },
  });
  return { resize: store.set, destroy: () => unmount(bot) };
}

test.each([
  { name: "React", start: react },
  { name: "Vue", start: vue },
  { name: "Solid", start: solid },
  { name: "Svelte", start: svelte },
])("$name updates one player and releases it on unmount", async ({ start }) => {
  const target = document.createElement("div");
  document.body.append(target);
  onTestFinished(() => target.remove());
  const drawBody = vi.fn<(input: BodyInput) => void>();
  const release = vi.fn();
  const material = defineMaterial({ create: () => ({ drawBody, release }) });
  const adapter = await start(target, { size: 64, paused: true, material });

  try {
    await expect.poll(() => drawBody.mock.lastCall?.[0].size).toBe(64);
    const canvas = target.querySelector("canvas");
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    const instance = drawBody.mock.lastCall![0].instance;
    adapter.resize(96);
    await expect.poll(() => drawBody.mock.lastCall?.[0].size).toBe(96);
    expect(target.querySelector("canvas")).toBe(canvas);
    expect(drawBody.mock.lastCall![0].instance).toBe(instance);
    expect(release).not.toHaveBeenCalled();
  } finally {
    await adapter.destroy();
  }
  expect(release).toHaveBeenCalledTimes(1);
  expect(target.querySelector("canvas")).toBeNull();
});
