import { loadMaterial } from "@core/materials/index.js";
import { resolveOptions } from "@core/player/options.js";
import { connectDevice } from "@core/webgl/device.js";
import { ACTIONS, createEngine, defineState } from "@meowsora/bloub-core";
import type { ActionDirection, ActionId, Theme } from "@meowsora/bloub-core";

import type { Settings } from "../../../settings.js";
import { createWebP } from "./webp.js";

const fps = 24;
const quality = 0.85;
const voiceWarmup = 1;
const lead = 0.35;
const tail = 0.65;
const rest = defineState({ duration: 1, pose() {} });

interface ExportOptions {
  settings: Settings;
  theme: Theme;
  size: number;
  format: "webp" | "png";
  animation: ActionId | "state";
  direction: ActionDirection | undefined;
}

function timeline(options: ExportOptions) {
  const { settings, size, animation, direction, theme } = options;
  const { shape, color, expression, view, state, material, level } = settings;
  const { scene } = resolveOptions({
    shape,
    color,
    expression,
    view,
    state,
    material,
    theme,
    size,
  });
  const { face } = scene;
  const action = ACTIONS.find((item) => item.id === animation);
  const engine = createEngine({ face, shape: scene.shape, state: action ? rest : state });
  const duration = action ? lead + action.durationFor(face) + tail : scene.state.duration;
  const poster = action ? lead + action.posterFor(face) : scene.state.posterFor(face);
  const warmup = !action && level !== undefined && options.format === "webp" ? voiceWarmup : 0;
  let triggered = false;

  if (!action) {
    engine.setLevel(level, 0);
  }

  function sample(time: number) {
    if (action && !triggered && time >= lead) {
      engine.play(action.id, lead, direction);
      triggered = true;
    }
    return engine.sample(time + warmup, size);
  }

  return { scene, duration, poster, sample };
}

async function encode(canvas: HTMLCanvasElement, format: ExportOptions["format"]) {
  const type = "image/" + format;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  if (!blob) {
    throw new Error("Could not encode the avatar");
  }
  if (blob.type !== type) {
    throw new DOMException("Cannot encode " + type, "NotSupportedError");
  }
  return blob;
}

async function renderAvatar(
  options: ExportOptions,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  signal.throwIfAborted();
  const { size, format } = options;
  const { scene, duration, poster, sample } = timeline(options);
  const create = await loadMaterial(scene.material);
  signal.throwIfAborted();

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  let lost = false;
  const device = connectDevice(canvas, {
    onLost() {
      lost = true;
    },
    onRestored() {},
  });
  if (!device) {
    throw new Error("WebGL 2 unavailable");
  }

  const still = format === "png";
  const input = {
    create,
    settings: scene.material,
    state: options.settings.state,
    size,
    still,
    contact: null,
    onCleanupError: () => {},
  };

  const draw = async (time: number, clock: number) => {
    signal.throwIfAborted();
    if (lost || !device.draw(sample(time), scene.colors, { ...input, clock })) {
      throw new Error("WebGL context lost");
    }
    const blob = await encode(canvas, format);
    signal.throwIfAborted();
    if (lost) {
      throw new Error("WebGL context lost");
    }
    return blob;
  };

  try {
    if (still) {
      return await draw(poster, 0);
    }

    const animation = createWebP(size);
    const count = Math.round(duration * fps);
    const timestamp = (i: number) => Math.round((i * duration * 1000) / count);

    for (let i = 0; i < count; i++) {
      const phase = i / count;
      const materialClock = (duration / Math.PI) * (1 - Math.cos(2 * Math.PI * phase));
      const blob = await draw(phase * duration, materialClock);
      const buffer = await blob.arrayBuffer();
      signal.throwIfAborted();
      animation.add(buffer, timestamp(i + 1) - timestamp(i));
      progress(Math.round(((i + 1) * 100) / count));
    }
    return animation.finish();
  } finally {
    device.disconnect();
  }
}

export { renderAvatar };
export type { ExportOptions };
