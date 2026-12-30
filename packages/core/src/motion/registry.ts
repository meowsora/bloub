import { createLookup } from "../catalog/lookup.js";
import { glance } from "./actions/glance.js";
import { hop } from "./actions/hop.js";
import { laugh } from "./actions/laugh.js";
import { nod } from "./actions/nod.js";
import { peek } from "./actions/peek.js";
import { shake } from "./actions/shake.js";
import { startle } from "./actions/startle.js";
import { stretch } from "./actions/stretch.js";
import { tilt } from "./actions/tilt.js";
import { wink } from "./actions/wink.js";
import type { ActionClip, StateClip } from "./clip.js";
import { idle } from "./states/idle.js";
import { listen } from "./states/listen.js";
import { sleep } from "./states/sleep.js";
import { speak } from "./states/speak.js";
import { think } from "./states/think.js";
import { work } from "./states/work.js";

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
const stateClips = [idle, listen, think, work, speak, sleep] as const;
const actionClips = [nod, shake, tilt, glance, startle, hop, laugh, wink, peek, stretch] as const;

type StateId = (typeof stateClips)[number]["id"];

type ActionId = (typeof actionClips)[number]["id"];

type StateInfo = Pick<StateClip<StateId>, "id" | "duration" | "follow"> & {
  readonly poster: number;
};

type ActionInfo = Pick<ActionClip<ActionId>, "id" | "duration" | "posterFor" | "durationFor">;

/** Public timing metadata. The engine owns the clip callbacks and transition policy. */
const STATES: readonly StateInfo[] = stateClips.map(({ id, duration, posterFor, follow }) => ({
  id,
  duration,
  poster: posterFor(),
  follow,
}));
/** Action duration depends on the expression at the start of each action. */
const ACTIONS: readonly ActionInfo[] = actionClips.map(
  ({ id, duration, posterFor, durationFor }) => ({
    id,
    duration,
    posterFor,
    durationFor,
  }),
);

/** Default continuous behavior. */
const DEFAULT_STATE = "idle" satisfies StateId;
/** Index private clips by their built-in IDs. */
const findAction = createLookup(actionClips);
const findState = createLookup(stateClips);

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
