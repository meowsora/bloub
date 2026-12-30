import { expect, test } from "vitest";

import { createEnvelope } from "../../packages/core/src/animation/envelope.js";
import { advanceSpeech } from "../../packages/core/src/animation/speech.js";
import {
  ACTIONS,
  createEngine,
  defineExpression,
  defineState,
  EXPRESSIONS,
} from "../../packages/core/src/index.js";
import type { StatePose } from "../../packages/core/src/index.js";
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
  const voice = createEnvelope({ startedAt: 0, rate: 26, level: 1 });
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
  const rest = sampler.sample(speech(0), 0);
  const peak = sampler.sample(speech(1), 1000);

  expect(peak.transform.scaleX).toBeGreaterThan(rest.transform.scaleX);
  expect(sampler.sample(speech(1), 2000)).toEqual(peak);
  expect(sampler.sample(speech(1, true), 2100)).toEqual(peak);
  expect(sampler.sample(speech(1, true), 3100)).toEqual(rest);
});

test("a manual gesture takes priority over a word accent on the same frame", () => {
  const sampler = createSampler();
  const rest = sampler.sample(speech(0), 0);
  sampler.sample(speech(1), 1000, { action: { clip: resolveAction("hop") } });
  const jump = sampler.sample(speech(1), 1400);
  expect(jump.transform.y).toBeLessThan(rest.transform.y - 0.1);
});

test("a custom state with a voice accent nods on the stressed word", () => {
  const pose = () => undefined;
  const speaking = defineState({ duration: 1, voice: { accent: "nod" }, pose });
  const silent = defineState({ duration: 1, pose });
  const [avatar, still] = [speaking, silent].map((state) =>
    createEngine({ state, expression: face }),
  );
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
    expect(engine.sample(time, 320)).toEqual(sampler.sample(speech(time), time * 1000));
  }
});

test("speech timing and the voice rate are validated at the boundary", () => {
  const engine = createEngine({ state: "speak" });
  expect(() => engine.setSpeech({ time: 0, accents: [1, 0.5] })).toThrow(RangeError);
  expect(() => defineState({ duration: 1, voice: { rate: 0 }, pose: () => undefined })).toThrow(
    RangeError,
  );
});

test.each(["wink", "peek", "startle", "laugh"] as const)(
  "a %s accent keeps its eyes while the audio is held or slowed down",
  (accent) => {
    const createSpeaker = (blinks: boolean) =>
      createEngine({
        state: defineState({
          duration: 2,
          voice: { accent },
          pose: (_, p) => blinks && p.blink({ at: 1.5, duration: 0.2 }),
        }),
      });
    const peak = ACTIONS.find((action) => action.id === accent)!.posterFor(EXPRESSIONS[0]!);

    for (const speed of [0, 0.02]) {
      const [avatar, control] = [createSpeaker(true), createSpeaker(false)];
      for (let time = 0; time < 4; time += 0.02) {
        const audio = time < peak ? time : peak + (time - peak) * speed;
        for (const engine of [avatar, control]) {
          engine.setSpeech({ time: audio, accents: [peak] }, time);
        }
        expect(avatar.sample(time).eyes, `${speed}x at ${time}`).toEqual(control.sample(time).eyes);
      }
    }
  },
);

test("automatic blinks return once the audio finishes a held accent", () => {
  const pose = (_: number, p: StatePose) => p.blink({ at: 1.5, duration: 0.2 });
  const avatar = createEngine({
    state: defineState({ duration: 2, voice: { accent: "wink" }, pose }),
  });
  const open = avatar.sample(0).eyes[0]!.height;
  avatar.setSpeech({ time: 0, accents: [0.2] }, 0);
  avatar.setSpeech({ time: 0.2, accents: [0.2] }, 0.2);
  avatar.setSpeech({ time: 0.2, accents: [0.2] }, 3);
  avatar.setSpeech(undefined, 3);
  expect(avatar.sample(5.5).eyes[0]!.height).toBeLessThan(open / 2);
});
