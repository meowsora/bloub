import { expect, test } from "vitest";

import { createEnvelope } from "../../packages/core/src/animation/envelope.js";
import { ACTIONS, defineExpression } from "../../packages/core/src/index.js";
import { flat } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";
import { createSampler } from "../../packages/core/src/player/sampler.js";
import { advanceSpeech } from "../../packages/core/src/player/speech.js";
import { resolveAction } from "../../packages/core/src/states/index.js";

const face = defineExpression({ from: "drowsy" });
const nod = ACTIONS.find((action) => action.id === "nod")!;

test("a word accent aligns with the expression-specific peak of the nod", () => {
  const accents = [1];
  const previous = advanceSpeech({ time: 0, accents }, face);
  const cue = advanceSpeech({ time: 0.99, accents }, face, previous);

  expect(cue?.start).toBeCloseTo(1 - nod.posterFor(face));
  expect(advanceSpeech({ time: 1, accents }, face, cue)?.start).toBeUndefined();
});

test("a clock correction holds the last time, but rewinding allows the word to trigger again", () => {
  const accents = [1];
  const first = advanceSpeech({ time: 1, accents }, face);
  const jitter = advanceSpeech({ time: 0.98, accents }, face, first);
  expect(jitter?.time).toBe(1);
  expect(jitter?.start).toBeUndefined();

  const rewind = advanceSpeech({ time: 0, accents }, face, jitter);
  expect(advanceSpeech({ time: 1, accents }, face, rewind)?.start).toBeDefined();
});

test("seeking past two words skips their nods and preserves the next one", () => {
  const accents = [1, 2, 3];
  const initial = advanceSpeech({ time: 0, accents }, face);
  const skipped = advanceSpeech({ time: 2.1, accents }, face, initial);
  expect(skipped?.start).toBeUndefined();
  expect(advanceSpeech({ time: 3, accents }, face, skipped)?.start).toBeCloseTo(
    3 - nod.posterFor(face),
  );
});

test("a late word timestamp starts the nod at rest instead of jumping to its peak", () => {
  const previous = advanceSpeech({ time: 0.95, accents: [] }, face);
  expect(advanceSpeech({ time: 1, accents: [1] }, face, previous)?.start).toBe(1);
});

test("removing a live level fades from the current value even during a rise", () => {
  const voice = createEnvelope(0, true, 1);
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
