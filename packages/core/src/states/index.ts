import { createLookup } from "../catalog/lookup.js";
import type { ActionClip, StateClip } from "./define.js";
import { glance } from "./glance.js";
import { hop } from "./hop.js";
import { idle } from "./idle.js";
import { laugh } from "./laugh.js";
import { listen } from "./listen.js";
import { nod } from "./nod.js";
import { peek } from "./peek.js";
import { shake } from "./shake.js";
import { sleep } from "./sleep.js";
import { speak } from "./speak.js";
import { startle } from "./startle.js";
import { stretch } from "./stretch.js";
import { think } from "./think.js";
import { tilt } from "./tilt.js";
import { wink } from "./wink.js";
import { work } from "./work.js";

/** Opaque clip identity, independent of labels or preset names. */
const CLIP = Symbol("clip");

interface CustomState {
  readonly kind: "state";
  readonly name: string;
  readonly [CLIP]: StateClip;
}

interface CustomAction {
  readonly kind: "action";
  readonly name: string;
  readonly [CLIP]: ActionClip;
}

/** Continuous behaviors are selected by state. One-shots run only on an explicit trigger. */
const behaviors = [idle, listen, think, work, speak, sleep] as const;
const gestures = [nod, shake, tilt, glance, startle, hop, laugh, wink, peek, stretch] as const;

type StateId = (typeof behaviors)[number]["id"];

type ActionId = (typeof gestures)[number]["id"];

type StateInfo = Pick<StateClip<StateId>, "id" | "duration" | "follow"> & {
  readonly poster: number;
};

type ActionInfo = Pick<ActionClip<ActionId>, "id" | "duration" | "posterFor" | "durationFor">;

/** Public timing metadata. The engine owns the clip callbacks and transition policy. */
const STATES: readonly StateInfo[] = behaviors.map(({ id, duration, posterFor, follow }) => ({
  id,
  duration,
  poster: posterFor(),
  follow,
}));
/** Action duration depends on the expression at the start of each gesture. */
const ACTIONS: readonly ActionInfo[] = gestures.map(({ id, duration, posterFor, durationFor }) => ({
  id,
  duration,
  posterFor,
  durationFor,
}));

/** Default continuous behavior. */
const DEFAULT_STATE = "idle" satisfies StateId;
/** Index private clips by their built-in IDs. */
const findAction = createLookup(gestures);
const findState = createLookup(behaviors);

type StateValue = StateId | CustomState;

type ActionValue = ActionId | CustomAction;

function resolveState(value: StateValue): StateClip {
  return typeof value === "string" ? findState(value) : value[CLIP];
}

function resolveAction(value: ActionValue): ActionClip {
  return typeof value === "string" ? findAction(value) : value[CLIP];
}

export { CLIP, STATES, ACTIONS, DEFAULT_STATE, resolveState, resolveAction };
export type { StateId, ActionId, StateValue, ActionValue, CustomState, CustomAction };
