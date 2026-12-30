import { DEFAULT_EXPRESSION, resolveExpression } from "../catalog/expressions.js";
import type { ExpressionValue } from "../catalog/expressions.js";
import { DEFAULT_SHAPE, resolveShape } from "../catalog/shapes.js";
import type { ShapeValue } from "../catalog/shapes.js";
import type { Frame } from "../drawing.js";
import type { ActionDirection } from "../states/define.js";
import { NATURAL_LOOK } from "../states/gaze.js";
import type { Look } from "../states/gaze.js";
import { DEFAULT_STATE, resolveAction, resolveState } from "../states/index.js";
import type { ActionValue, StateValue } from "../states/index.js";
import { checkNumber } from "../validation.js";
import { createPlaybackEngine } from "./playback.js";

interface EngineOptions {
  /** Starting state. Defaults to idle. */
  state?: StateValue;
  /** Resting body, built in or custom. Defaults to the circle. */
  shape?: ShapeValue;
  /** Resting face, built in or custom. Defaults to natural. */
  face?: ExpressionValue;
  /** Time in seconds at which the starting state begins. Defaults to zero. */
  now?: number;
}

/** All times are in seconds on a monotonic clock owned by the caller. */
interface AvatarEngine {
  /** Enter a new loop, blending from the visible pose. */
  setState(id: StateValue, now: number): void;
  /** Play one gesture over the current loop. Sleep ignores gestures. */
  play(id: ActionValue, now: number, direction?: ActionDirection): void;
  setShape(shape: ShapeValue, now: number): void;
  setFace(face: ExpressionValue, now: number): void;
  /** Replace the look. Omitted fields reset to natural gaze, drift and blinking. */
  setLook(look?: Partial<Look>): void;
  /** Normalized input at the given time in seconds (default last sample). Omitting a live level fades to silence. */
  setLevel(level?: number, now?: number): void;
  /** Optional CSS canvas size applies optical correction to the final pose. */
  sample(now: number, size?: number): Frame;
}

function createEngine({
  state = DEFAULT_STATE,
  shape = DEFAULT_SHAPE,
  face = DEFAULT_EXPRESSION,
  now = 0,
}: EngineOptions = {}): AvatarEngine {
  let sampledAt = checkNumber(now, "time");
  const engine = createPlaybackEngine({
    state: resolveState(state),
    face: resolveExpression(face),
    shape: resolveShape(shape),
    now,
  });

  // A headless clock keeps its last input until the next setLevel call.
  let level: number | undefined;
  return {
    setState: (value, time) =>
      engine.setState(resolveState(value), checkNumber(time, "time"), level),
    play(id, time, direction) {
      engine.play(resolveAction(id), checkNumber(time, "time"), direction);
    },
    setShape: (value, time) => engine.setShape(resolveShape(value), checkNumber(time, "time")),
    setFace: (value, time) => engine.setFace(resolveExpression(value), checkNumber(time, "time")),
    setLook(fields = {}) {
      const look = { ...NATURAL_LOOK, ...fields };
      checkNumber(look.yaw, "yaw");
      checkNumber(look.pitch, "pitch");
      checkNumber(look.spin, "spin");
      checkNumber(look.mix, "mix", 0, 1);
      checkNumber(look.wander, "wander", 0, 1);
      checkNumber(look.blink, "blink", 0, 1);
      engine.setLook(look);
    },
    setLevel(value, time = sampledAt) {
      if (value !== undefined) {
        checkNumber(value, "level", 0, 1);
      }
      engine.setLevel(value, checkNumber(time, "time"));
      level = value;
    },
    sample(time, size) {
      if (size !== undefined) {
        checkNumber(size, "size", Number.MIN_VALUE);
      }
      sampledAt = checkNumber(time, "time");
      return engine.sample(time, size);
    },
  };
}

export { createEngine };
export type { EngineOptions, AvatarEngine };
