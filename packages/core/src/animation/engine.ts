import { DEFAULT_EXPRESSION, resolveExpression } from "../catalog/expressions.js";
import type { ExpressionValue } from "../catalog/expressions.js";
import { DEFAULT_SHAPE, resolveShape } from "../catalog/shapes.js";
import type { ShapeValue } from "../catalog/shapes.js";
import type { Frame } from "../frame.js";
import type { ActionDirection } from "../motion/clip.js";
import { NATURAL_LOOK } from "../motion/look.js";
import type { Look } from "../motion/look.js";
import { DEFAULT_STATE, resolveAction, resolveState } from "../motion/registry.js";
import type { ActionValue, StateValue } from "../motion/registry.js";
import { checkNumber } from "../validation.js";
import { createPlaybackEngine } from "./playback.js";
import { checkSpeech } from "./speech.js";
import type { SpeechTiming } from "./speech.js";

interface EngineOptions {
  /** Starting state. Defaults to idle. */
  state?: StateValue;
  /** Resting body, built in or custom. Defaults to the circle. */
  shape?: ShapeValue;
  /** Resting face, built in or custom. Defaults to natural. */
  expression?: ExpressionValue;
  /** Time in seconds at which the starting state begins. Defaults to zero. */
  now?: number;
}

/** All times are in seconds on a monotonic clock owned by the caller. */
interface AvatarEngine {
  /** Enter a new loop, blending from the visible pose. */
  setState(state: StateValue, now: number): void;
  /** Play one action over the current loop. Sleep ignores actions. */
  play(action: ActionValue, now: number, direction?: ActionDirection): void;
  setShape(shape: ShapeValue, now: number): void;
  setExpression(expression: ExpressionValue, now: number): void;
  /** Replace the look. Omitted fields reset to natural gaze, drift and blinking. */
  setLook(look?: Partial<Look>): void;
  /** Normalized input at the given time in seconds (default last sample). Omitting a live level fades to silence. */
  setLevel(level?: number, now?: number): void;
  /** Accent stressed words in speaking states. Update the audio time before each sample (default last sample). */
  setSpeech(speech?: SpeechTiming, now?: number): void;
  /** Optional CSS canvas size applies optical correction to the final pose. */
  sample(now: number, size?: number): Frame;
}

function createEngine({
  state = DEFAULT_STATE,
  shape = DEFAULT_SHAPE,
  expression = DEFAULT_EXPRESSION,
  now = 0,
}: EngineOptions = {}): AvatarEngine {
  let sampledAt = checkNumber(now, "time");
  const engine = createPlaybackEngine({
    state: resolveState(state),
    face: resolveExpression(expression),
    shape: resolveShape(shape),
    now,
  });

  // A headless clock keeps its last input until the next setLevel call.
  let level: number | undefined;
  let speech: SpeechTiming | undefined;
  return {
    setState: (value, time) =>
      engine.setState(resolveState(value), checkNumber(time, "time"), level),
    play(action, time, direction) {
      engine.play({ clip: resolveAction(action), direction }, checkNumber(time, "time"));
    },
    setShape: (value, time) => engine.setShape(resolveShape(value), checkNumber(time, "time")),
    setExpression: (value, time) =>
      engine.setFace(resolveExpression(value), checkNumber(time, "time")),
    setLook(fields) {
      const look = { ...NATURAL_LOOK, ...fields };
      for (const key of ["yaw", "pitch", "spin"] as const) {
        checkNumber(look[key], key);
      }
      for (const key of ["mix", "wander", "blink"] as const) {
        checkNumber(look[key], key, 0, 1);
      }
      engine.setLook(look);
    },
    setLevel(value, time = sampledAt) {
      if (value !== undefined) {
        checkNumber(value, "level", 0, 1);
      }
      engine.setLevel(value, checkNumber(time, "time"));
      level = value;
    },
    setSpeech(value, time = sampledAt) {
      speech = value && checkSpeech(value, speech);
      engine.setSpeech(speech, checkNumber(time, "time"));
    },
    sample(time, size) {
      if (size !== undefined) {
        checkNumber(size, "size", Number.MIN_VALUE);
      }
      sampledAt = checkNumber(time, "time");
      return engine.sample(time, { size });
    },
  };
}

export { createEngine };
export type { EngineOptions, AvatarEngine };
