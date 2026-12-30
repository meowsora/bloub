import { demoSize } from "@/constants";

const solid = {
  component: `import { BloubBot, flat } from "@meowsora/bloub-solid";

export function AgentAvatar(props: { isThinking: boolean }) {
  return (
    <BloubBot
      material={flat}
      shape="cloud"
      size={128}
      state={props.isThinking ? "think" : "idle"}
    />
  );
}`,
  props: `import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-solid";

export function Assistant() {
  let bot: AvatarHandle | undefined;

  function findAvatar() {
    bot?.canvas.scrollIntoView({ block: "center" });
  }

  return (
    <>
      <BloubBot
        ref={(handle) => {
          bot = handle;
        }}
        material={flat}
        class="agent-avatar"
        style={{ "background-color": "#eef2ff" }}
      />

      <button onClick={findAvatar}>Find avatar</button>
    </>
  );
}`,
  level: `import { BloubBot, flat } from "@meowsora/bloub-solid";

export const Speaker = (props: { level?: number }) => (
  <BloubBot
    material={flat}
    state="speak"
    level={props.level}
    size={96}
  />
);`,
  speech: `import { BloubBot, flat } from "@meowsora/bloub-solid";

const accents = [2.29, 3.94, 6.46];
const secondSentence = 3.12;

type ReplyProps = {
  time: number;
  level: number;
  ended: boolean;
};

export function Reply(props: ReplyProps) {
  return (
    <BloubBot
      material={flat}
      state="speak"
      expression={props.time < secondSentence ? "concern" : "smile"}
      level={props.level}
      speech={{ time: props.time, accents, ended: props.ended }}
    />
  );
}`,
  controls: `import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-solid";
import { createSignal } from "solid-js";

export function Preview() {
  let bot: AvatarHandle | undefined;
  const [paused, setPaused] = createSignal(false);

  function replay() {
    setPaused(false);
    bot?.replay();
  }

  return (
    <>
      <BloubBot
        ref={(handle) => {
          bot = handle;
        }}
        material={flat}
        state="think"
        paused={paused()}
      />

      <button
        disabled={paused()}
        onClick={() => bot?.play("wink")}
      >
        Wink
      </button>

      <button onClick={() => setPaused(!paused())}>
        {paused() ? "Resume" : "Pause"}
      </button>

      <button onClick={replay}>Replay</button>
    </>
  );
}`,
  render: `import { BloubBot, flat, type RenderStatus } from "@meowsora/bloub-solid";
import { createSignal, Show } from "solid-js";

export function StatusAvatar() {
  const [status, setStatus] = createSignal<RenderStatus>();
  const failed = () =>
    status() === "unavailable" || status() === "error";

  return (
    <Show
      when={!failed()}
      fallback={<span>Preview unavailable</span>}
    >
      <BloubBot
        material={flat}
        size={80}
        onRenderStatus={(next) => setStatus(next)}
      />

      <Show when={status() === "lost"}>
        <span>Recovering…</span>
      </Show>
    </Show>
  );
}`,
  shapes: `import { BloubBot, flat, type ShapeId } from "@meowsora/bloub-solid";

export function Character(props: { id: ShapeId }) {
  return (
    <BloubBot
      material={flat}
      shape={props.id}
      expression="smile"
    />
  );
}`,
  colors: `import { BloubBot, flat, type Theme } from "@meowsora/bloub-solid";

export function ThemedAvatar(props: { theme: Theme }) {
  return (
    <div data-theme={props.theme}>
      <BloubBot
        material={flat}
        shape="cloud"
        theme={props.theme}
        size={96}
      />
    </div>
  );
}`,
  custom: `import { BloubBot, type AvatarHandle } from "@meowsora/bloub-solid";

import { aurora, float, mellow, petal, shy } from "./character";

export function Petal() {
  let bot: AvatarHandle | undefined;
  const material = aurora.with({ strength: 0.7 });

  return (
    <>
      <BloubBot
        ref={(handle) => {
          bot = handle;
        }}
        size={${demoSize}}
        shape={petal}
        expression={mellow}
        state={float}
        follow
        material={material}
      />

      <button onClick={() => bot?.play(shy, "left")}>Bow left</button>
    </>
  );
}`,
};

export { solid };
