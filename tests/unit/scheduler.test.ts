import { expect, onTestFinished, test, vi } from "vitest";

import { subscribeFrames } from "../../packages/core/src/player/scheduler.js";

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
