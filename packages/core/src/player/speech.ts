import type { Face } from "../geometry/face.js";
import { resolveAction } from "../states/index.js";
import { checkNumber } from "../validation.js";

/** Timestamped emphasis uses the nod's expression-specific peak. */
const NOD = resolveAction("nod");
/** Ignore backward clock corrections up to one 30 fps frame, in seconds. */
const CLOCK_TOLERANCE = 1 / 30;

/** Audio position and stressed word times in seconds on the same utterance clock. */
interface SpeechTiming {
  readonly time: number;
  readonly accents: readonly number[];
  /** Release the final nod and decay to silence even if time has stopped. */
  readonly ended?: boolean;
}

interface SpeechCursor {
  readonly time: number;
  readonly consumed: number;
  /** Start of a newly due nod on the audio timeline, in seconds. */
  readonly start: number | undefined;
}

function resolveSpeech(input: SpeechTiming, previous?: SpeechTiming): SpeechTiming {
  const { time, accents } = input;
  checkNumber(time, "speech time", 0);
  if (accents !== previous?.accents) {
    let last = 0;
    for (const at of accents) {
      last = checkNumber(at, "accent time", last);
    }
  }
  return input;
}

/** Keep a stable clock through jitter. A deliberate rewind starts a new pass. */
function advanceSpeech(
  input: SpeechTiming | undefined,
  face: Face,
  previous?: SpeechCursor,
): SpeechCursor | undefined {
  if (!input || input.ended) {
    return undefined;
  }
  const continuing = previous && input.time >= previous.time - CLOCK_TOLERANCE;
  const time = continuing ? Math.max(previous.time, input.time) : input.time;
  const consumed = continuing ? previous.consumed : -1;
  const next = input.accents.find((at) => at >= time && at > consumed) ?? Infinity;
  const onset = next - NOD.posterFor(face);
  if (onset > time) {
    return { time, consumed, start: undefined };
  }
  // A new utterance or a late cue must begin at rest, even without a full lead-in.
  return { time, consumed: next, start: previous && previous.time <= onset ? onset : time };
}

export { advanceSpeech, resolveSpeech };
export type { SpeechTiming, SpeechCursor };
