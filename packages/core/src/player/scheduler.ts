type FrameListener = (ms: number) => void;

/** Display timestamps jitter, so a frame this many milliseconds early still counts as due. */
const EARLY_MS = 1;

/** Pick the display frames to draw so that their average rate stays within a limit. */
function createPacer() {
  let slot = -Infinity;
  let drawn = -Infinity;
  let limit: number | undefined;

  return {
    /** Whether the frame at `ms` should be drawn. Without a limit every frame is. */
    due(ms: number, maxFps: number | undefined) {
      const interval = maxFps === undefined ? 0 : 1000 / maxFps;
      const steady = maxFps === limit;
      // The schedule can lag behind the last draw, so a changed limit waits from the draw itself.
      if (maxFps !== undefined && ms + EARLY_MS < (steady ? slot : drawn) + interval) {
        return false;
      }
      // Keep the cadence while the same limit runs on time. Otherwise count from this frame.
      slot = steady && ms - slot < 2 * interval ? slot + interval : ms;
      drawn = ms;
      limit = maxFps;
      return true;
    },
    /** Make the next frame due. */
    reset() {
      slot = -Infinity;
      drawn = -Infinity;
    },
  };
}

// All avatars share the display's frame loop and keep their own playback clocks.
let loop: ReturnType<typeof startLoop> | undefined;

function startLoop() {
  const listeners = new Set<FrameListener>();
  let request = requestAnimationFrame(tick);

  function tick(ms: number) {
    // A late callback belongs to its original loop, even after a new subscription.
    if (!listeners.size) {
      return;
    }
    request = requestAnimationFrame(tick);

    for (const listener of Array.from(listeners)) {
      try {
        // Skip anyone unsubscribed by an earlier listener.
        if (listeners.has(listener)) {
          listener(ms);
        }
      } catch (error) {
        reportError(error);
      }
    }
  }

  return {
    listeners,
    cancel: () => cancelAnimationFrame(request),
  };
}

function subscribeFrames(listener: FrameListener): () => void {
  loop ??= startLoop();
  const { listeners, cancel } = loop;
  listeners.add(listener);

  return () => {
    if (listeners.delete(listener) && listeners.size === 0) {
      loop = undefined;
      cancel();
    }
  };
}

export { createPacer, subscribeFrames };
