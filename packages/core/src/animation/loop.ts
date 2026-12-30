import type { StateClip } from "../states/define.js";
import type { Appearance } from "../states/poses.js";
import { createEnvelope } from "./envelope.js";

/** Tolerance for comparing a cyclic blink onset to an absolute boundary, in seconds. */
const TIME_EPSILON = 1e-9;

/** Each loop keeps its voice and skipped blinks while fading out. */
function createLoop(state: StateClip, startedAt: number, idleOffset: number, level?: number) {
  const morphEnd = startedAt + state.morph;
  const envelope = createEnvelope(startedAt, state.id === "speak", level);
  let guards: { from: number; until: number }[] = [];

  function protect(now: number, until = now) {
    // A blink fits inside one cycle. Keep its onset even after a gesture is interrupted.
    guards = guards.filter((guard) => guard.until + state.duration >= now);
    const last = guards.at(-1);
    if (last && last.until >= now) {
      last.until = until;
    } else if (until > now) {
      guards.push({ from: now, until });
    }
  }

  function pose(now: number, input: Appearance, voice = envelope.at(now)) {
    return state.pose(now - startedAt, {
      ...input,
      idleOffset,
      ...voice,
      suppressBlink(onset) {
        const time = now + onset;
        return guards.some(
          ({ from, until }) => time >= from - TIME_EPSILON && time <= until + TIME_EPSILON,
        );
      },
    });
  }

  /** Keep moving with the last voice sample and release future blinks. */
  function leave(now: number) {
    protect(now);
    const voice = envelope.at(now);
    return { pose: (time: number, input: Appearance) => pose(time, input, voice), protect };
  }

  return {
    state,
    startedAt,
    morphEnd,
    voiceAt: envelope.at,
    setLevel: envelope.set,
    pose,
    protect,
    leave,
  };
}

export { createLoop };
