import { expect, onTestFinished, test, vi } from "vitest";

import { createPacer, subscribeFrames } from "../../packages/core/src/player/scheduler.js";

test("a late frame cannot restart a stopped loop or tick a new one", () => {
  const request = vi.fn<(callback: FrameRequestCallback) => number>().mockReturnValue(0);
  const cancel = vi.fn();
  vi.stubGlobal("requestAnimationFrame", request);
  vi.stubGlobal("cancelAnimationFrame", cancel);

  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  const listener = vi.fn();
  const stop = subscribeFrames(listener);
  const stopOther = subscribeFrames(vi.fn());
  onTestFinished(stop);
  onTestFinished(stopOther);
  const stale = request.mock.calls[0]![0];
  stopOther();
  expect(cancel).not.toHaveBeenCalled();
  stop();
  expect(cancel).toHaveBeenCalledExactlyOnceWith(0);
  stale(100);
  expect(request).toHaveBeenCalledTimes(1);

  const unsubscribe = subscribeFrames(listener);
  onTestFinished(unsubscribe);
  const next = request.mock.lastCall![0];
  stale(110);
  expect(listener).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(2);
  stop();
  next(120);
  expect(listener).toHaveBeenCalledExactlyOnceWith(120);
  expect(request).toHaveBeenCalledTimes(3);
});

/** Timestamps of the frames drawn during one second of a display refreshing at `hz`. */
function drawn(hz: number, maxFps: number | undefined) {
  const pacer = createPacer();
  const frames = Array.from({ length: hz }, (_, index) => 16 + (index * 1000) / hz);
  return frames.filter((ms) => pacer.due(ms, maxFps));
}

test.each([60, 75, 144, 200, 240])("a %i Hz display keeps the frame limit on average", (hz) => {
  expect(Math.abs(drawn(hz, 30).length - 30)).toBeLessThanOrEqual(1);
});

test("every frame is due without a limit or with one above the refresh rate", () => {
  expect(drawn(60, undefined)).toHaveLength(60);
  expect(drawn(60, 120)).toHaveLength(60);
});

test("a late or reset pacer draws at once and does not burst afterwards", () => {
  const pacer = createPacer();
  expect(pacer.due(16, 10)).toBe(true);
  expect(pacer.due(32, 10)).toBe(false);
  pacer.reset();
  expect(pacer.due(48, 10)).toBe(true);
  expect(pacer.due(5000, 10)).toBe(true);
  expect(pacer.due(5016, 10)).toBe(false);
});

test("a limit that comes back counts from the last frame drawn without it", () => {
  const pacer = createPacer();
  pacer.due(100, 10);
  pacer.due(250, undefined);
  expect(pacer.due(267, 10)).toBe(false);
  expect(pacer.due(350, 10)).toBe(true);
});

test("a raised limit does not draw two frames back to back", () => {
  const pacer = createPacer();
  pacer.due(100, 10);
  expect(pacer.due(150, 30)).toBe(true);
  expect(pacer.due(167, 30)).toBe(false);
});

test("a changed limit waits from the last frame drawn, not from a schedule that lags", () => {
  const pacer = createPacer();
  pacer.due(100, 10);
  pacer.due(283, 10);
  expect(pacer.due(300, 30)).toBe(false);
  expect(pacer.due(317, 30)).toBe(true);
});
