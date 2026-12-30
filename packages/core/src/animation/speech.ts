import { checkNumber } from "../validation.js";

/** Ignore backward clock corrections up to one 30 fps frame, in seconds. */
const CLOCK_TOLERANCE = 1 / 30;

/** Audio position and stressed word times in seconds on the same utterance clock. */
interface SpeechTiming {
  readonly time: number;
  readonly accents: readonly number[];
  /** Release the final accent even if time has stopped. The player also fades to silence. */
  readonly ended?: boolean;
}

interface SpeechCursor {
  readonly time: number;
  readonly consumed: number;
  /** Start of a newly due accent on the audio timeline, in seconds. */
  readonly start: number | undefined;
}

function checkSpeech(input: SpeechTiming, previous?: SpeechTiming): SpeechTiming {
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

/**
 * Keep a stable clock through jitter. A deliberate rewind starts a new pass.
 * The lead is the time in seconds from the start of an accent to its peak.
 */
function advanceSpeech(input: SpeechTiming, lead: number, previous?: SpeechCursor): SpeechCursor {
  const continuing = previous && input.time >= previous.time - CLOCK_TOLERANCE;
  const time = continuing ? Math.max(previous.time, input.time) : input.time;
  const consumed = continuing ? previous.consumed : -1;
  const next = input.accents.find((at) => at >= time && at > consumed) ?? Infinity;
  const onset = next - lead;
  if (onset > time) {
    return { time, consumed, start: undefined };
  }
  // A new utterance or a late cue must begin at rest, even without a full lead-in.
  return { time, consumed: next, start: previous && previous.time <= onset ? onset : time };
}

export { advanceSpeech, checkSpeech };
export type { SpeechTiming, SpeechCursor };
