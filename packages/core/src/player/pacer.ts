/** Display timestamps jitter. Accept a frame up to this many milliseconds early. */
const EARLY_MS = 1;

/** Thin out display frames to an average rate at any refresh rate. */
function createPacer() {
  let dueMs = -Infinity;

  return {
    /** Decide whether to draw this display frame. Every frame passes without a limit. */
    admit(timestampMs: number, maxFps = Infinity): boolean {
      const intervalMs = 1000 / maxFps;
      // A raised limit applies right away instead of waiting out the previous interval.
      dueMs = Math.min(dueMs, timestampMs + intervalMs);
      if (timestampMs < dueMs - EARLY_MS) {
        return false;
      }

      // Advance on a fixed grid to keep the average. After a stall, start over without catching up.
      dueMs += intervalMs;
      if (dueMs <= timestampMs) {
        dueMs = timestampMs + intervalMs;
      }
      return true;
    },

    /** Admit the next display frame. */
    reset() {
      dueMs = -Infinity;
    },
  };
}

export { createPacer };
