import { SURFACE } from "../materials/value.js";
import type { MaterialError } from "../materials/value.js";
import type { ActionDirection } from "../states/define.js";
import { resolveAction } from "../states/index.js";
import type { ActionValue } from "../states/index.js";
import { warnOnce } from "../warn.js";
import { connectDevice } from "../webgl/device.js";
import type { DeviceConnection } from "../webgl/device.js";
import { resolveOptions, sameHeldFrame } from "./options.js";
import type { ResolvedOptions } from "./options.js";
import { trackPointer } from "./pointer.js";
import { createSampler } from "./sampler.js";
import type { GestureRequest } from "./sampler.js";
import { subscribeFrames } from "./scheduler.js";
import type { AvatarOptions, MountedAvatar, RenderStatus } from "./types.js";
import { fitBuffer, watchViewport } from "./viewport.js";

/** Stagger idle blinks by up to 1.4 seconds across adjacent mounts. */
const BLINK_RANGE_MS = 1400;
/** Step in milliseconds, coprime to the range so nearby mounts stay out of sync. */
const BLINK_STEP_MS = 537;

let idleOffsetMs = 0;

function unavailable(
  canvas: HTMLCanvasElement,
  options: ResolvedOptions,
  cause?: unknown,
): MountedAvatar {
  let current: ResolvedOptions | undefined = options;
  // A framework may discard a transient mount before the first status callback.
  queueMicrotask(() => current?.onRenderStatus?.("unavailable", cause));
  return {
    canvas,
    update(props) {
      if (current) {
        current = resolveOptions(props, current);
      }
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
  let options = resolveOptions(initial);
  let requested = options;
  let rendering = false;
  let restartPending = false;
  let queuedGesture: GestureRequest | undefined;
  let destroyed = false;
  let device: DeviceConnection | undefined;
  resize();
  try {
    device = connectDevice(canvas, { onLost: lost, onRestored: restored });
  } catch (cause) {
    return unavailable(canvas, options, cause);
  }
  if (!device) {
    return unavailable(canvas, options);
  }

  const { draw, renew, disconnect } = device;
  const sampler = createSampler(idleOffsetMs / 1000);
  idleOffsetMs = (idleOffsetMs + BLINK_STEP_MS) % BLINK_RANGE_MS;
  const pointer = trackPointer(canvas);
  let viewport: ReturnType<typeof watchViewport> | undefined;
  let unsubscribe: (() => void) | undefined;
  let status: RenderStatus | undefined;
  let contextLost = false;

  function inactive() {
    return destroyed || contextLost || viewport?.visible === false;
  }

  function acceptsGestures() {
    const { paused, state } = requested.scene;
    return !paused && state.allowActions;
  }

  function stop() {
    unsubscribe?.();
    unsubscribe = undefined;
    sampler.suspend();
    pointer.stop();
  }

  function deactivate() {
    queuedGesture = undefined;
    stop();
  }

  function report(next: RenderStatus, cause?: unknown) {
    if (destroyed || next === status) {
      return;
    }
    status = next;
    if (cause !== undefined) {
      warnOnce(String(cause));
    }
    options.onRenderStatus?.(next, cause);
  }

  function materialError(error: MaterialError) {
    const listener = options.onMaterialError;
    if (listener) {
      // Finish device bookkeeping before calling host code.
      queueMicrotask(() => {
        if (!destroyed) {
          listener(error);
        }
      });
    } else {
      warnOnce(String(error.cause));
    }
  }

  function lost() {
    contextLost = true;
    deactivate();
    report("lost");
  }

  function restored() {
    contextLost = false;
    schedule();
  }

  /** All changes share one display tick, including resize and audio updates. */
  function schedule() {
    if (inactive()) {
      return deactivate();
    }
    if (!viewport?.visible) {
      return stop();
    }
    const { paused, follow, material } = options.scene;
    if (paused) {
      sampler.suspend();
    }
    if (!paused && (follow || material.contact)) {
      pointer.start(material.contact);
    } else {
      pointer.stop();
    }
    unsubscribe ??= subscribeFrames(tick);
  }

  function tick(ms: number) {
    if (!canvas.isConnected || !viewport?.visible) {
      return deactivate();
    }

    // A single scene owns every callback until its frame finishes.
    rendering = true;
    try {
      render(ms);
    } finally {
      rendering = false;
      if (destroyed) {
        disconnect();
      } else if (restartPending || requested !== options) {
        commit();
      }
    }
  }

  function render(ms: number) {
    const { scene } = options;
    const { material } = scene;
    if (scene.paused) {
      stop();
    }

    const point = pointer.read(scene.follow && scene.state.follow);
    // A gesture triggered by this frame's callbacks belongs to the next sample.
    const gesture = queuedGesture;
    queuedGesture = undefined;
    let presented: boolean;
    try {
      const frame = sampler.sample(options, ms, point?.gaze ?? null, gesture);
      if (destroyed) {
        return;
      }
      presented = draw(frame, scene.colors, {
        create: material[SURFACE],
        options: material.options,
        clock: sampler.clock,
        state: scene.targetState,
        size: scene.size,
        still: scene.paused,
        contact: point?.contact ?? null,
        onError: (phase, cause) => materialError({ material, phase, cause }),
      });
    } catch (cause) {
      stop();
      report("error", cause);
      return;
    }

    if (!presented) {
      return lost();
    }
    report("ready");
  }

  function resize() {
    const { size } = options.scene;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    fitBuffer(canvas, size);
  }

  /** Apply the latest eligible trigger to the scene that will actually be sampled. */
  function request(next: ResolvedOptions, restart = false) {
    requested = next;
    if (restart || !acceptsGestures()) {
      queuedGesture = undefined;
    }
    restartPending ||= restart;
    if (!rendering) {
      commit();
    }
  }

  function commit() {
    const previous = options.scene;
    const restart = restartPending;
    options = requested;
    restartPending = false;

    const { scene } = options;
    if (!restart && status !== "error" && sameHeldFrame(previous, scene)) {
      return;
    }
    if (restart) {
      sampler.rewind();
      renew();
    }
    if (scene.size !== previous.size) {
      resize();
    }
    schedule();
  }

  function update(props: AvatarOptions) {
    if (!destroyed) {
      request(resolveOptions(props, requested));
    }
  }

  function replay() {
    if (!destroyed) {
      request(requested, true);
    }
  }

  function play(action: ActionValue, direction?: ActionDirection) {
    if (!inactive() && acceptsGestures()) {
      queuedGesture = { action: resolveAction(action, direction), direction };
    }
  }

  function destroy() {
    if (destroyed) {
      return;
    }
    destroyed = true;
    deactivate();
    viewport?.disconnect();
    if (!rendering) {
      disconnect();
    }
  }

  try {
    viewport = watchViewport(canvas, {
      onResize() {
        if (fitBuffer(canvas, options.scene.size)) {
          schedule();
        }
      },
      onVisibilityChange: schedule,
    });
    schedule();
  } catch (cause) {
    destroy();
    throw cause;
  }

  return { canvas, update, replay, play, destroy };
}

export { mountAvatar };
