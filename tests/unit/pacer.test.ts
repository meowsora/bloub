import { expect, test } from "vitest";

import { createPacer } from "../../packages/core/src/player/pacer.js";

/** Display timestamps in milliseconds, rounded down like browsers with coarse timers. */
function displayFrames(hz: number, seconds: number, startMs = 0) {
  return Array.from({ length: hz * seconds }, (_, i) => startMs + Math.floor((i * 1000) / hz));
}

test("every display frame passes without a limit", () => {
  const pacer = createPacer();
  expect(displayFrames(240, 1).every((ms) => pacer.admit(ms))).toBe(true);
});

test.each([60, 75, 90, 120, 144, 165, 240])(
  "a %i Hz display averages every limit up to its refresh rate",
  (hz) => {
    for (const maxFps of [0.5, 10, 24, 30, 45, 60]) {
      const pacer = createPacer();
      const drawn = displayFrames(hz, 20).filter((ms) => pacer.admit(ms, maxFps));
      expect(Math.abs(drawn.length - 20 * maxFps), `${maxFps} fps`).toBeLessThanOrEqual(1);
    }
  },
);

test("a limit above the refresh rate draws every display frame", () => {
  const pacer = createPacer();
  expect(displayFrames(60, 2).every((ms) => pacer.admit(ms, 120))).toBe(true);
});

test("a stall does not cause a burst of catch-up frames", () => {
  const pacer = createPacer();
  displayFrames(60, 1).forEach((ms) => pacer.admit(ms, 30));
  const drawn = displayFrames(60, 1, 5000).filter((ms) => pacer.admit(ms, 30));
  expect(drawn.length).toBeLessThanOrEqual(31);
});

test("raising the limit does not wait out the previous interval", () => {
  const pacer = createPacer();
  pacer.admit(0, 1);
  expect(pacer.admit(100, 1)).toBe(false);
  expect(displayFrames(60, 1, 117).findIndex((ms) => pacer.admit(ms, 60))).toBeLessThanOrEqual(1);
});

test("a reset admits the next display frame", () => {
  const pacer = createPacer();
  pacer.admit(0, 1);
  expect(pacer.admit(16, 1)).toBe(false);
  pacer.reset();
  expect(pacer.admit(17, 1)).toBe(true);
});
