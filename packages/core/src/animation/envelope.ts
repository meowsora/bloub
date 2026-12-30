import { ease } from "../math.js";

/** Maximum time in seconds to replace a running preview with live input. */
const PREVIEW_HANDOFF = 0.75;

interface EnvelopeOptions {
  readonly startedAt: number;
  /** Filter rate in inverse seconds. */
  readonly rate: number;
  /** Live level at the start, or undefined to begin with the preview. */
  readonly level?: number | undefined;
}

/** A single handoff per loop. Once live, missing samples target silence. */
function createEnvelope({ startedAt, rate, level: initial }: EnvelopeOptions) {
  let liveAt = initial === undefined ? undefined : startedAt;
  let level = initial;
  let changedAt = startedAt;
  let first = 0;
  let second = 0;
  let third = 0;

  /** Exact response of three cascaded filters, independent of the rendering clock. */
  function integrate(now: number) {
    const target = level ?? 0;
    const t = rate * Math.max(0, now - changedAt);
    if (t === 0) {
      return [first, second, third] as const;
    }
    const decay = Math.exp(-t);
    if (decay === 0) {
      return [target, target, target] as const;
    }
    const a = first - target;
    const b = second - target;
    return [
      target + a * decay,
      target + (b + a * t) * decay,
      target + (third - target + (b + (a * t) / 2) * t) * decay,
    ] as const;
  }

  function set(value: number | undefined, now: number) {
    if (value === level) {
      return;
    }
    if (value !== undefined) {
      liveAt ??= now;
    }
    [first, second, third] = integrate(now);
    if (value === undefined) {
      // Release from the visible level, even if the signal was still rising.
      first = third;
      second = third;
    }
    level = value;
    changedAt = now;
  }

  function at(now: number) {
    if (liveAt === undefined) {
      return {};
    }
    const duration = Math.min(PREVIEW_HANDOFF, liveAt - startedAt);
    const input = duration <= 0 ? 1 : ease(now - liveAt, 0, duration);
    return input === 0 ? {} : { level: integrate(now)[2], input };
  }

  return { at, set };
}

export { createEnvelope };
