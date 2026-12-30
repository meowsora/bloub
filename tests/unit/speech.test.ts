import { expect, test } from "vitest";

import { createEnvelope } from "../../packages/core/src/animation/envelope.js";
import { advanceSpeech } from "../../packages/core/src/animation/speech.js";
import {
  ACTIONS,
  createEngine,
  defineExpression,
  defineState,
} from "../../packages/core/src/index.js";
import { resolveAction } from "../../packages/core/src/motion/registry.js";
import { flat } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";
import { createSampler } from "../../packages/core/src/player/sampler.js";

const face = defineExpression({ from: "drowsy" });
const nod = ACTIONS.find((action) => action.id === "nod")!;
const lead = nod.posterFor(face);

test("a word accent aligns with the expression-specific peak of the nod", () => {
  const accents = [1];
  const previous = advanceSpeech({ time: 0, accents }, lead);
  const cue = advanceSpeech({ time: 0.99, accents }, lead, previous);

  expect(cue.start).toBeCloseTo(1 - lead);
  expect(advanceSpeech({ time: 1, accents }, lead, cue).start).toBeUndefined();
});

test("a clock correction holds the last time, but rewinding allows the word to trigger again", () => {
  const accents = [1];
  const first = advanceSpeech({ time: 1, accents }, lead);
  const jitter = advanceSpeech({ time: 0.98, accents }, lead, first);
  expect(jitter.time).toBe(1);
  expect(jitter.start).toBeUndefined();

  const rewind = advanceSpeech({ time: 0, accents }, lead, jitter);
  expect(advanceSpeech({ time: 1, accents }, lead, rewind).start).toBeDefined();
});

test("seeking past two words skips their nods and preserves the next one", () => {
  const accents = [1, 2, 3];
  const initial = advanceSpeech({ time: 0, accents }, lead);
  const skipped = advanceSpeech({ time: 2.1, accents }, lead, initial);
  expect(skipped.start).toBeUndefined();
  expect(advanceSpeech({ time: 3, accents }, lead, skipped).start).toBeCloseTo(3 - lead);
});

test("a late word timestamp starts the nod at rest instead of jumping to its peak", () => {
  const previous = advanceSpeech({ time: 0.95, accents: [] }, lead);
  expect(advanceSpeech({ time: 1, accents: [1] }, lead, previous).start).toBe(1);
});

test("removing a live level fades from the current value even during a rise", () => {
  const voice = createEnvelope(0, 26, 1);
  const before = voice.at(0.05).level!;
  expect(before).toBeGreaterThan(0);
  voice.set(undefined, 0.05);
  expect(voice.at(0.05).level).toBe(before);
  expect(voice.at(0.06).level).toBeLessThan(before);
  expect(voice.at(1)).toMatchObject({ input: 1, level: expect.closeTo(0) });
});

function speech(time: number, ended = false) {
  return resolveOptions({
    material: flat,
    state: "speak",
    level: 0,
    speech: { time, accents: [1], ended },
  });
}

test("a stopped audio clock holds the nod until playback ends", () => {
  const sampler = createSampler();
  const rest = sampler.sample(speech(0), 0, null, undefined);
  const peak = sampler.sample(speech(1), 1000, null, undefined);

  expect(peak.transform.scaleX).toBeGreaterThan(rest.transform.scaleX);
  expect(sampler.sample(speech(1), 2000, null, undefined)).toEqual(peak);
  expect(sampler.sample(speech(1, true), 2100, null, undefined)).toEqual(peak);
  expect(sampler.sample(speech(1, true), 3100, null, undefined)).toEqual(rest);
});

test("a manual gesture takes priority over a word accent on the same frame", () => {
  const sampler = createSampler();
  const rest = sampler.sample(speech(0), 0, null, undefined);
  sampler.sample(speech(1), 1000, null, { action: resolveAction("hop"), direction: undefined });
  const jump = sampler.sample(speech(1), 1400, null, undefined);
  expect(jump.transform.y).toBeLessThan(rest.transform.y - 0.1);
});

test("a custom state with a voice accent nods on the stressed word", () => {
  const pose = () => undefined;
  const speaking = defineState({ duration: 1, voice: { accent: "nod" }, pose });
  const silent = defineState({ duration: 1, pose });
  const [avatar, still] = [speaking, silent].map((state) => createEngine({ state, face }));
  const rest = still!.sample(0);

  for (const engine of [avatar!, still!]) {
    engine.setSpeech({ time: 0, accents: [1] }, 0);
    engine.setSpeech({ time: 1, accents: [1] }, 1);
  }
  expect(avatar!.sample(1).transform.scaleX).toBeGreaterThan(rest.transform.scaleX);
  expect(still!.sample(1)).toEqual(rest);
});

test("the headless engine and the player place accents identically", () => {
  const engine = createEngine({ state: "speak" });
  const sampler = createSampler();
  engine.setLevel(0, 0);
  for (const time of [0, 0.4, 0.7, 0.9, 1, 1.2, 1.5]) {
    engine.setSpeech({ time, accents: [1] }, time);
    expect(engine.sample(time, 320)).toEqual(
      sampler.sample(speech(time), time * 1000, null, undefined),
    );
  }
});

test("speech timing and the voice rate are validated at the boundary", () => {
  const engine = createEngine({ state: "speak" });
  expect(() => engine.setSpeech({ time: 0, accents: [1, 0.5] })).toThrow(RangeError);
  expect(() => defineState({ duration: 1, voice: { rate: 0 }, pose: () => undefined })).toThrow(
    RangeError,
  );
});
