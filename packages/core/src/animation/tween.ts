import { APPEARANCE_DURATION } from "../constants.js";
import { ease, ramp } from "../math.js";

/** Repeated retargets need a nonzero initial velocity to follow a moving input. */
function appearanceWeightAt(
  now: number,
  { startedAt, redirected }: { startedAt: number; redirected: boolean },
) {
  const end = startedAt + APPEARANCE_DURATION;
  return redirected ? 1 - (1 - ramp(now, startedAt, end)) ** 3 : ease(now, startedAt, end);
}

function createTween<T>(initial: T, blend: (from: T, to: T, t: number) => T) {
  let from = initial;
  let to = initial;
  let startedAt: number | undefined;
  let redirected = false;

  function at(now: number) {
    if (startedAt === undefined || now >= startedAt + APPEARANCE_DURATION) {
      return to;
    }
    // Share the source while time is held so consumers can reuse uploads by reference.
    const t = appearanceWeightAt(now, { startedAt, redirected });
    return t === 0 ? from : blend(from, to, t);
  }

  /** Omit time to apply a paused edit immediately. */
  function redirect(target: T, now?: number) {
    if (target === to) {
      return;
    }

    from = now === undefined ? to : at(now);
    redirected = from !== to;
    to = target;
    startedAt = now;
  }

  return { at, redirect };
}

export { appearanceWeightAt, createTween };
