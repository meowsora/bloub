import { COLORS, DEFAULT_COLOR, createEngine } from "@meowsora/bloub-core";
import type { ACTIONS, EXPRESSIONS, STATES, ActionDirection, Shape } from "@meowsora/bloub-core";
import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

import { useText } from "@/i18n";
import { useInk } from "@/theme";

import { DemoButton, Toolbar } from "../demo";
import { draw } from "../draw";

const lead = 0.35;
const tail = 0.65;

const step = 1 / 60;

const canvasSize = 480;

interface Scene {
  face: (typeof EXPRESSIONS)[number];
  state: (typeof STATES)[number];
  action: (typeof ACTIONS)[number];
  shape: Shape;
  size: number;
  trigger: number;
  duration: number;
  poster: number;
  direction: ActionDirection | undefined;
}

function Comparison({
  scene,
  playing,
  onPlaying,
  speed,
  onSpeed,
}: {
  scene: Scene;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  speed: number;
  onSpeed: (speed: number) => void;
}) {
  const t = useText();
  const { face, state, action, shape, size, trigger, direction, duration, poster } = scene;
  const ink = useInk();
  const id = shape.color === DEFAULT_COLOR ? ink : shape.color;
  const color = COLORS.find((item) => item.id === id)!;
  const end = duration + tail;

  const left = useRef<HTMLCanvasElement>(null);
  const right = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLOutputElement>(null);
  const position = useRef(playing ? -lead : poster);
  const seek = useRef<(time: number) => void>(() => {});

  useLayoutEffect(() => {
    const options = { expression: face, state: state.id, shape };
    let base = createEngine(options);
    let overlay = createEngine(options);
    let previous = -Infinity;

    function render(time: number) {
      if (time < previous) {
        base = createEngine(options);
        overlay = createEngine(options);
        previous = -Infinity;
      }

      if (previous < 0 && time >= 0) {
        overlay.play(action.id, trigger, direction);
      }

      previous = time;
      position.current = time;

      draw(left.current!, base.sample(trigger + time, size), color);
      draw(right.current!, overlay.sample(trigger + time, size), color);

      slider.current!.value = String(time);
      clock.current!.value = time.toFixed(3) + " s";
    }

    seek.current = render;
    render(position.current);

    if (!playing) {
      return;
    }

    let request = 0;
    let last: number | undefined;

    function tick(now: number) {
      const time = position.current + ((now - (last ?? now)) / 1000) * speed;
      last = now;
      render(time > end ? -lead : time);
      request = requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(request);
      last = undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      stop();
      if (entry?.isIntersecting) {
        request = requestAnimationFrame(tick);
      }
    });
    observer.observe(left.current!);

    return () => {
      stop();
      observer.disconnect();
    };
  }, [action, color, direction, end, face, playing, shape, size, speed, state, trigger]);

  function pauseAt(time: number) {
    onPlaying(false);
    seek.current(Math.max(-lead, Math.min(end, time)));
  }

  return (
    <>
      <div className="mb-4.5 flex items-center justify-evenly gap-3 rounded-2xl bg-muted px-1.5 py-3.5 min-[44rem]:min-h-[238px] min-[44rem]:p-6">
        {[
          { ref: left, label: t.compare, caption: t.stateNames[state.id] + " · " + t.compare },
          {
            ref: right,
            label: t.overlay,
            caption:
              state.id === "sleep"
                ? t.skipped
                : t.stateNames[state.id] + " + " + t.actionNames[action.id],
          },
        ].map(({ ref, label, caption }) => (
          <figure
            key={label}
            className="grid min-w-0 grid-cols-1 justify-items-center max-[44rem]:max-w-[47%]"
          >
            <canvas
              className="h-auto w-[220px] max-w-full"
              role="img"
              aria-label={label}
              width={canvasSize}
              height={canvasSize}
              ref={ref}
            />

            <figcaption className="text-center text-xs text-muted-foreground min-[44rem]:text-[13px]">
              {caption}
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="grid gap-3.5">
        <div className="flex items-center gap-3 text-[13px]">
          <DemoButton aria-label={playing ? t.pause : t.play} onClick={() => onPlaying(!playing)}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </DemoButton>

          <input
            className="h-6.5 w-20 min-w-0 flex-1 accent-foreground"
            ref={slider}
            type="range"
            min={-lead}
            max={end}
            step="any"
            aria-label={t.timeline}
            onChange={(e) => pauseAt(e.target.valueAsNumber)}
          />

          <output
            className="w-[8ch] shrink-0 text-right text-xs text-muted-foreground tabular-nums"
            ref={clock}
            aria-live="off"
          />
        </div>

        <Toolbar className="min-[44rem]:gap-1.5">
          <DemoButton
            onClick={() => {
              seek.current(-lead);
              onPlaying(true);
            }}
          >
            <RotateCcwIcon data-icon="inline-start" />
            {t.restart}
          </DemoButton>

          <DemoButton onClick={() => pauseAt(position.current - step)}>{t.prevFrame}</DemoButton>
          <DemoButton onClick={() => pauseAt(position.current + step)}>{t.nextFrame}</DemoButton>

          <DemoButton onClick={() => pauseAt(0)}>{t.trigger}</DemoButton>
          <DemoButton disabled={state.id === "sleep"} onClick={() => pauseAt(poster)}>
            {t.poster}
          </DemoButton>

          <select
            className="h-8.5 rounded-lg border bg-background px-2 text-[13px]"
            aria-label={t.speed}
            value={speed}
            onChange={(e) => onSpeed(Number(e.target.value))}
          >
            <option value="1">1×</option>
            <option value="0.5">0.5×</option>
            <option value="0.25">0.25×</option>
          </select>
        </Toolbar>
      </div>
    </>
  );
}

export { Comparison };
export type { Scene };
