import { SURFACE } from "../materials/material.js";
import type { MaterialError } from "../materials/material.js";
import type { ActionRequest } from "../motion/clip.js";
import { resolveAction } from "../motion/registry.js";
import { warnOnce } from "../warn.js";
import { connectDevice } from "../webgl/device.js";
import type { DeviceConnection } from "../webgl/device.js";
import { resolveOptions } from "./options.js";
import type { ResolvedOptions } from "./options.js";
import { createPacer } from "./pacer.js";
import { trackPointer } from "./pointer.js";
import { createSampler } from "./sampler.js";
import { subscribeFrames } from "./scheduler.js";
import type { AvatarOptions, MountedAvatar, RenderStatus } from "./types.js";
import { fitBuffer, watchViewport } from "./viewport.js";

/** Stagger idle blinks by up to 1.4 seconds across adjacent mounts. */
const BLINK_RANGE_MS = 1400;
/** Step in milliseconds, coprime to the range so nearby mounts stay out of sync. */
const BLINK_STEP_MS = 537;

let idleOffsetMs = 0;

/**
 * An idle player waits for its next frame. Requests made while drawing apply once the frame
 * finishes. A lost player waits for its context, and an error waits for any new request.
 */
type PlayerPhase = "idle" | "drawing" | "lost" | "error" | "destroyed";

/** How a frame ended. */
interface FrameOutcome {
  readonly status: Exclude<RenderStatus, "unavailable">;
  readonly cause?: unknown;
}

function createUnavailableAvatar(
  canvas: HTMLCanvasElement,
  options: AvatarOptions,
  cause: unknown,
): MountedAvatar {
  let current: AvatarOptions | undefined = options;
  // A framework may discard a transient mount before the first status callback.
  queueMicrotask(() => current?.onRenderStatus?.("unavailable", cause));
  return {
    canvas,
    update(props) {
      current = props;
    },
    play() {},
    replay() {},
    destroy() {
      current = undefined;
    },
  };
}

/** Mount an avatar on a canvas. Call destroy before discarding the canvas. */
function mountAvatar(canvas: HTMLCanvasElement, initial: AvatarOptions): MountedAvatar {
  let phase: PlayerPhase = "idle";
  let status: RenderStatus | undefined;
  let options = resolveOptions(initial);
  let requested = options;
  let restartPending = false;
  let queuedAction: ActionRequest | undefined;
  let unsubscribe: (() => void) | undefined;
  const pacer = createPacer();
  let device: DeviceConnection;
  resize();
  try {
    device = connectDevice(canvas, { onLost: () => settle({ status: "lost" }), onRestored });
  } catch (cause) {
    return createUnavailableAvatar(canvas, initial, cause);
  }

  const { draw, renew, disconnect } = device;
  const sampler = createSampler(idleOffsetMs / 1000);
  idleOffsetMs = (idleOffsetMs + BLINK_STEP_MS) % BLINK_RANGE_MS;
  const pointer = trackPointer(canvas);
  const viewport = watchViewport(canvas, {
    onResize() {
      if (fit()) {
        schedule();
      }
    },
    onVisibilityChange: schedule,
  });

  function inactive() {
    return phase === "destroyed" || phase === "lost" || viewport.visible === false;
  }

  function acceptsActions() {
    return !requested.paused && requested.scene.state.allowActions;
  }

  function stop() {
    unsubscribe?.();
    unsubscribe = undefined;
    sampler.suspend();
    pacer.reset();
    pointer.stop();
  }

  function deactivate() {
    queuedAction = undefined;
    stop();
  }

  function onRestored() {
    phase = "idle";
    schedule();
  }

  /** All changes share one display tick, including resize and audio updates. */
  function schedule() {
    if (inactive()) {
      return deactivate();
    }
    if (!viewport.visible) {
      return;
    }
    const { paused, follow, scene } = options;
    if (!paused && (follow || scene.material.contact)) {
      pointer.start(scene.material.contact);
    } else {
      pointer.stop();
    }
    unsubscribe ??= subscribeFrames(tick);
  }

  function tick(timestampMs: number) {
    if (!canvas.isConnected || !viewport.visible) {
      return deactivate();
    }
    if (options.paused) {
      stop();
    } else if (!pacer.admit(timestampMs, options.maxFps)) {
      return;
    }

    phase = "drawing";
    const outcome = render(timestampMs);
    try {
      settle(outcome);
    } finally {
      if (restartPending || requested !== options) {
        commit();
      }
    }
  }

  /** A single scene owns every callback until its frame finishes. */
  function render(timestampMs: number): FrameOutcome {
    const { scene, paused, follow } = options;
    const { material } = scene;
    const { gaze, contact } = pointer.read({ follow: follow && scene.state.follow });
    // An action triggered by this frame's callbacks belongs to the next sample.
    const action = queuedAction;
    queuedAction = undefined;
    try {
      const frame = sampler.sample(options, timestampMs, { pointer: gaze, action });
      // A pose callback can destroy the player.
      const presented =
        phase === "destroyed" ||
        draw({
          create: material[SURFACE],
          frame,
          colors: scene.colors,
          options: material.options,
          time: sampler.clock,
          state: scene.targetState,
          size: scene.size,
          paused,
          contact,
          onError: (step, cause) => reportMaterial({ material, phase: step, cause }),
        });
      return { status: presented ? "ready" : "lost" };
    } catch (cause) {
      return { status: "error", cause };
    }
  }

  /** Leave the drawing phase or react to a context loss, then tell the host about any change. */
  function settle({ status: next, cause }: FrameOutcome) {
    if (phase === "destroyed") {
      return disconnect();
    }
    phase = next === "ready" ? "idle" : next;
    if (next === "lost") {
      renew();
      deactivate();
    } else if (next === "error") {
      stop();
    }
    if (next === status) {
      return;
    }
    status = next;
    if (cause !== undefined) {
      warnOnce(String(cause));
    }
    options.onRenderStatus?.(next, cause);
  }

  function reportMaterial(error: MaterialError) {
    const listener = options.onMaterialError;
    if (listener) {
      // Finish device bookkeeping before calling host code.
      queueMicrotask(() => {
        if (phase !== "destroyed") {
          listener(error);
        }
      });
    } else {
      warnOnce(String(error.cause));
    }
  }

  function resize() {
    const { size } = options.scene;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    fit();
  }

  /** Resizing the buffer clears it, so the frame limit must not delay the next draw. */
  function fit() {
    const resized = fitBuffer(canvas, options.scene.size);
    if (resized) {
      pacer.reset();
    }
    return resized;
  }

  /** Apply the latest eligible trigger to the scene that will actually be sampled. */
  function request(next: ResolvedOptions, { restart = false }: { restart?: boolean } = {}) {
    requested = next;
    if (restart || !acceptsActions()) {
      queuedAction = undefined;
    }
    restartPending ||= restart;
    if (phase !== "drawing") {
      commit();
    }
  }

  function commit() {
    const previous = options;
    const restart = restartPending;
    options = requested;
    restartPending = false;
    if (phase === "destroyed") {
      return;
    }

    const { scene, paused } = options;
    const held = previous.paused && paused && previous.scene === scene;
    if (held && !restart && phase !== "error") {
      return;
    }
    if (restart) {
      sampler.rewind();
      pacer.reset();
      renew();
    }
    if (scene.size !== previous.scene.size) {
      resize();
    }
    schedule();
  }

  return {
    canvas,
    update: (props) => request(resolveOptions(props, requested)),
    replay: () => request(requested, { restart: true }),
    play(action, direction) {
      if (!inactive() && acceptsActions()) {
        queuedAction = { clip: resolveAction(action), direction };
      }
    },
    destroy() {
      if (phase === "destroyed") {
        return;
      }
      const drawing = phase === "drawing";
      phase = "destroyed";
      deactivate();
      viewport.disconnect();
      if (!drawing) {
        disconnect();
      }
    },
  };
}

export { mountAvatar };
