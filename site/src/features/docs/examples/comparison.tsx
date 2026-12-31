import { ACTIONS, DEFAULT_COLOR, EXPRESSIONS, SHAPES, STATES, flat } from "@meowsora/bloub-react";
import type { ActionDirection } from "@meowsora/bloub-react";
import { useState } from "react";

import { avatarExamples } from "@/components/avatar-code";
import { Choice, Direction } from "@/components/choice";
import { Code } from "@/components/code";
import { directional } from "@/constants";
import { localized, useText } from "@/i18n";
import { useInk } from "@/theme";

import { DemoButton } from "../demo";
import { Comparison } from "./timeline";
import type { Scene } from "./timeline";

const triggers = [0.4, 1.21, 1.68, 2.27, 3.9];

const opticalSizes = [16, 24, 64, 128, 256];

const combinations = EXPRESSIONS.flatMap((face) =>
  STATES.flatMap((state) => ACTIONS.map((action) => ({ face, state, action }))),
);

const initialIndex = combinations.findIndex(
  ({ face, state, action }) =>
    face.id === "natural" && state.id === "think" && action.id === "wink",
);

function SceneCode({ face, shape, state, action, direction, size }: Scene) {
  const ink = useInk();
  const options = {
    material: flat,
    shape: shape.id,
    expression: face.id,
    state: state.id,
    color: shape.color === DEFAULT_COLOR ? ink : undefined,
    size,
  };

  return <Code {...avatarExamples(options, { action: action.id, direction })} />;
}

function ComparisonDemo() {
  const t = useText();

  const [index, setIndex] = useState(initialIndex);
  const { face, state, action } = combinations[index]!;
  const [shape, setShape] = useState(SHAPES[0]!);
  const [size, setSize] = useState(64);
  const [trigger, setTrigger] = useState(1.21);
  const [side, setSide] = useState<ActionDirection>();
  const [speed, setSpeed] = useState(1);

  const [playing, setPlaying] = useState(true);

  const canDirect = directional.includes(action.id) && state.id !== "sleep";
  const direction = canDirect ? side : undefined;
  const duration = action.durationFor(face);
  const poster = action.posterFor(face);
  const scene = { face, shape, state, action, direction, trigger, size, duration, poster };

  function choose(f: string, s: string, a: string) {
    setIndex(
      combinations.findIndex((c) => c.face.id === f && c.state.id === s && c.action.id === a),
    );
  }

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[13px]">
        <DemoButton
          onClick={() => setIndex((index + combinations.length - 1) % combinations.length)}
        >
          {t.previousSet}
        </DemoButton>
        <span>
          {index + 1} / {combinations.length}
        </span>
        <DemoButton onClick={() => setIndex((index + 1) % combinations.length)}>
          {t.nextSet}
        </DemoButton>
      </div>

      <div className="my-5 grid grid-cols-2 gap-x-3 gap-y-4 text-[13px] *:flex *:flex-col *:items-stretch *:gap-1 min-[44rem]:grid-cols-4">
        <Choice
          label={t.expression}
          options={EXPRESSIONS.map((e) => e.id)}
          labels={t.faceNames}
          value={face.id}
          onChange={(id) => choose(id, state.id, action.id)}
        />

        <Choice
          label={t.state}
          options={STATES.map((s) => s.id)}
          labels={t.stateNames}
          value={state.id}
          onChange={(id) => choose(face.id, id, action.id)}
        />

        <Choice
          label={t.action}
          options={ACTIONS.map((a) => a.id)}
          labels={t.actionNames}
          value={action.id}
          onChange={(id) => choose(face.id, state.id, id)}
        />

        <Direction disabled={!canDirect} value={side} onChange={setSide} />

        <Choice
          label={t.shape}
          options={SHAPES.map((s) => s.id)}
          labels={t.shapeNames}
          value={shape.id}
          onChange={(id) => setShape(SHAPES.find((s) => s.id === id)!)}
        />

        <Choice
          label={t.opticalSize}
          options={opticalSizes}
          suffix=" px"
          value={size}
          onChange={setSize}
        />

        <Choice
          label={t.triggerTime}
          options={triggers}
          suffix=" s"
          value={trigger}
          onChange={setTrigger}
        />

        <div>
          {t.duration}
          <strong className="flex h-8.5 items-center font-medium">
            {state.id === "sleep" ? t.ignored : Math.round(duration * 1000) + " ms"}
          </strong>
        </div>
      </div>

      <Comparison
        key={index}
        scene={scene}
        playing={playing}
        speed={speed}
        onPlaying={setPlaying}
        onSpeed={setSpeed}
      />

      <p className="my-3.5 text-[13px] text-muted-foreground">
        {state.id === "sleep" ? t.notes.sleep : t.notes[action.id]}
      </p>

      <SceneCode {...scene} />
    </div>
  );
}

export default localized(ComparisonDemo);
