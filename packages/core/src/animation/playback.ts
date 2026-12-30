import { APPEARANCE_DURATION } from "../constants.js";
import { fitBody } from "../geometry/body.js";
import type { Lean } from "../geometry/body.js";
import { blendGaze } from "../geometry/face.js";
import type { HeadGaze, ResolvedFace } from "../geometry/face.js";
import { blendShapes } from "../geometry/shape.js";
import type { FittedShape } from "../geometry/shape.js";
import { ease, ramp } from "../math.js";
import type { ActionClip, ActionRequest, StateClip } from "../motion/clip.js";
import { NATURAL_LOOK } from "../motion/look.js";
import type { Look } from "../motion/look.js";
import { createLoop } from "./loop.js";
import type { Departure } from "./loop.js";
import { blendPoses, capturePose, renderFrame } from "./snapshot.js";
import type { CapturedPose } from "./snapshot.js";
import { advanceSpeech } from "./speech.js";
import type { SpeechCursor, SpeechTiming } from "./speech.js";
import { appearanceWeightAt, createTween } from "./tween.js";

interface PlaybackOptions {
  readonly state: StateClip;
  readonly shape: FittedShape;
  readonly face: ResolvedFace;
  readonly gaze?: HeadGaze;
  readonly now?: number;
  readonly idleOffset?: number;
}

/** Which layers of the live loop to combine. */
interface LoopLayers {
  readonly departure?: Departure | undefined;
  readonly voice?: ReturnType<ReturnType<typeof createLoop>["voiceAt"]>;
}

/** Animate the old expression until a second change interrupts the blend. */
interface ExpressionFade {
  readonly startedAt: number;
  readonly from: ResolvedFace | CapturedPose;
}

interface ActiveAction {
  readonly clip: ActionClip;
  readonly startedAt: number;
  readonly duration: number;
  readonly direction: -1 | 1;
  readonly restingFace: ResolvedFace;
  readonly interrupted: { pose: CapturedPose; duration: number } | undefined;
  /** When present, both time and startedAt use the audio clock in seconds. */
  audioTime: number | undefined;
}

/** Shared timeline for validated inputs from the player and the headless engine. */
function createPlaybackEngine(options: PlaybackOptions) {
  const { idleOffset = 0 } = options;
  const shapes = createTween(options.shape, blendShapes);
  const gaze = createTween(options.gaze ?? options.face.gaze, blendGaze);
  let restingFace = options.face;
  let expressionFade: ExpressionFade | undefined;
  let look = NATURAL_LOOK;
  let targetX = 0;
  let lean: Lean | undefined;
  let activeLoop = createLoop(options.state, { startedAt: options.now ?? 0, idleOffset });
  let departure: Departure | undefined;
  let activeAction: ActiveAction | undefined;
  let speech: SpeechCursor | undefined;

  function departureAt(now: number) {
    return now < activeLoop.transitionEnd ? departure : undefined;
  }

  function actionAt(now: number) {
    return activeAction &&
      (activeAction.audioTime ?? now) < activeAction.startedAt + activeAction.duration
      ? activeAction
      : undefined;
  }

  function fadeAt(now: number) {
    return expressionFade && now < expressionFade.startedAt + APPEARANCE_DURATION
      ? expressionFade
      : undefined;
  }

  function appearanceAt(now: number, face = restingFace) {
    return { restingFace: face, eyes: face.eyes, gap: face.gap, gaze: gaze.at(now), look };
  }

  function stateAt(
    now: number,
    face: ResolvedFace,
    { departure: previous, voice = activeLoop.voiceAt(now) }: LoopLayers,
  ) {
    const input = appearanceAt(now, face);
    const arriving = activeLoop.pose(now, input, voice);
    if (!previous) {
      return arriving;
    }
    const leaving = previous.pose(arriving.gaze, now, input);
    return blendPoses(leaving, arriving, ease(now, activeLoop.startedAt, activeLoop.transitionEnd));
  }

  function loopAt(now: number, layers: LoopLayers) {
    const arriving = stateAt(now, restingFace, layers);
    const fade = fadeAt(now);
    if (!fade) {
      return arriving;
    }
    const { from } = fade;
    const interrupted = typeof from === "function";
    const leaving = interrupted ? from(arriving.gaze) : stateAt(now, from, layers);
    const weight = appearanceWeightAt(now, { startedAt: fade.startedAt, redirected: interrupted });
    return blendPoses(leaving, arriving, weight);
  }

  function baseAt(now: number) {
    const voice = activeLoop.voiceAt(now);
    const base = loopAt(now, { departure: departureAt(now), voice });
    return { base, voice, silhouette: shapes.at(now) };
  }

  function visibleAt(now: number, { base, voice, silhouette } = baseAt(now)) {
    const action = actionAt(now);
    if (!action) {
      return base;
    }

    // Pose the action on the live eyes and stance. Only authored channels change.
    const { clip, duration, interrupted, direction } = action;
    const elapsed = (action.audioTime ?? now) - action.startedAt;
    const phase = elapsed / duration;
    const accent = clip.pose(phase * clip.duration, {
      ...base,
      footOffset: () => fitBody(silhouette, base.stance, lean).footOffset,
      look,
      direction,
      restingFace: action.restingFace,
      ...voice,
    });
    if (interrupted && elapsed < interrupted.duration) {
      // Cubic easing limits the peak speed of the handoff.
      const u = ramp(elapsed, 0, interrupted.duration);
      return blendPoses(interrupted.pose(base.gaze), accent, u * u * (3 - 2 * u));
    }
    return accent;
  }

  function resolveDirection({ clip, direction }: ActionRequest): -1 | 1 | undefined {
    if (!clip.direction) {
      return 1;
    }
    if (direction) {
      return direction === "left" ? -1 : 1;
    }
    if (activeLoop.state.follow && targetX !== 0) {
      return targetX < 0 ? -1 : 1;
    }
  }

  /** Start an action on the display clock, or on the audio clock when one is given. */
  function play(request: ActionRequest, now: number, audio?: { start: number; time: number }) {
    const { clip } = request;
    if (!activeLoop.state.allowActions) {
      return;
    }
    const playing = actionAt(now);
    // Repeated accents must let the head rise before the next dip.
    if (playing?.clip === clip && clip === activeLoop.state.voice.accent) {
      return;
    }

    const duration = clip.durationFor(restingFace);
    const previous = departureAt(now);
    const releasing = !!previous?.hasAction;
    const handoff = clip.transition > 0 && (releasing || !!playing);
    let direction = resolveDirection(request);
    let frame: ReturnType<typeof baseAt> | undefined;
    let interrupted: ActiveAction["interrupted"];
    if (!direction || handoff) {
      frame = baseAt(now);
      const visible = visibleAt(now, frame);
      const facingLeft = visible.gaze.yaw < 0;
      const turnLeft = clip.direction === "opposite" ? !facingLeft : facingLeft;
      direction ??= turnLeft ? -1 : 1;
      if (releasing) {
        frame.base = loopAt(now, { voice: frame.voice });
      }
      if (handoff) {
        const remaining = releasing ? activeLoop.transitionEnd - now : 0;
        interrupted = {
          pose: capturePose(visible, frame.base.gaze),
          duration: Math.min(Math.max(clip.transition, remaining), duration * clip.handoffLimit),
        };
      }
    }
    // A captured action must blend out only once.
    if (releasing) {
      departure = undefined;
    }

    activeAction = {
      clip,
      duration,
      direction,
      restingFace,
      interrupted,
      startedAt: audio?.start ?? now,
      audioTime: audio?.time,
    };
    protectBlinks(activeAction, now);
    return frame;
  }

  /** Hold back automatic blinks for the rest of the protected part, measured on the action's clock. */
  function protectBlinks(action: ActiveAction, now: number) {
    const { clip, startedAt, duration, audioTime = now } = action;
    const protection = clip.protectBlink;
    const elapsed = audioTime - startedAt;
    const until = protection
      ? Math.max(now, now - elapsed + duration * protection.until + (protection.tail ?? 0))
      : now;
    activeLoop.protect(now, until);
    departureAt(now)?.protect?.(now, until);
  }

  /** Follow the audio clock. An action requested on the same frame takes priority over an accent. */
  function setSpeech(
    timing: SpeechTiming | undefined,
    now: number,
    { skipAccent = false }: { skipAccent?: boolean } = {},
  ) {
    const { accent } = activeLoop.state.voice;
    speech =
      accent && timing && !timing.ended
        ? advanceSpeech(timing, accent.posterFor(restingFace), speech)
        : undefined;

    if (activeAction?.audioTime !== undefined) {
      if (!speech) {
        const elapsed = activeAction.audioTime - activeAction.startedAt;
        activeAction = { ...activeAction, startedAt: now - elapsed, audioTime: undefined };
      } else if (speech.time < activeAction.audioTime) {
        activeAction = undefined;
      } else {
        activeAction.audioTime = speech.time;
      }
    }
    // A held or slowed accent also holds its blink protection.
    if (activeAction) {
      protectBlinks(activeAction, now);
    }
    if (accent && speech?.start !== undefined && !skipAccent && !actionAt(now)) {
      play({ clip: accent }, now, { start: speech.start, time: speech.time });
    }
  }

  function setState(next: StateClip, now: number, level: number | undefined) {
    const incoming = createLoop(next, { startedAt: now, idleOffset, level });
    const previous = departureAt(now);
    const playing = actionAt(now);
    // Only live expressions can follow a new loop. A snapshot owns the whole stance.
    if (playing || previous || typeof fadeAt(now)?.from === "function") {
      departure = {
        pose: capturePose(visibleAt(now), incoming.pose(now, appearanceAt(now)).gaze),
        hasAction: !!playing || !!previous?.hasAction,
      };
      expressionFade = undefined;
    } else {
      departure = activeLoop.leave(now);
    }
    activeAction = undefined;
    activeLoop = incoming;
  }

  function setLook(next: Look, pointer?: { x: number; lean: Lean }) {
    look = next;
    targetX = pointer?.x ?? (next.mix > 0 ? next.yaw : 0);
    lean = pointer?.lean;
  }

  /** Omit time to apply a paused edit immediately. */
  function setFace(next: ResolvedFace, now?: number, nextGaze = next.gaze) {
    if (next !== restingFace) {
      expressionFade =
        now === undefined ? undefined : { startedAt: now, from: captureExpression(next, now) };
      restingFace = next;
    }
    gaze.redirect(nextGaze, now);
  }

  function captureExpression(next: ResolvedFace, now: number) {
    if (!fadeAt(now)) {
      return restingFace;
    }
    const layers = { departure: departureAt(now) };
    return capturePose(loopAt(now, layers), stateAt(now, next, layers).gaze);
  }

  function setLevel(next: number | undefined, now: number) {
    activeLoop.setLevel(next, now);
  }

  function sample(
    now: number,
    { size, action }: { size?: number | undefined; action?: ActionRequest | undefined } = {},
  ) {
    // A player trigger and its first frame share one sample of the live loop.
    const frame = (action && play(action, now)) ?? baseAt(now);
    return renderFrame(visibleAt(now, frame), frame.silhouette, { size, lean });
  }

  return {
    setState,
    play,
    setShape: shapes.redirect,
    setFace,
    setLook,
    setLevel,
    setSpeech,
    sample,
  };
}

type PlaybackEngine = ReturnType<typeof createPlaybackEngine>;

export { createPlaybackEngine };
export type { PlaybackEngine };
