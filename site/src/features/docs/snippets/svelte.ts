import { demoSize } from "@/constants";

const svelte = {
  component: `<script lang="ts">
  import { BloubBot, flat } from "@meowsora/bloub-svelte";

  let { isThinking }: { isThinking: boolean } = $props();
</script>

<BloubBot
  material={flat}
  shape="cloud"
  size={128}
  state={isThinking ? "think" : "idle"}
/>`,
  props: `<script lang="ts">
  import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-svelte";

  let bot: AvatarHandle;

  function findAvatar() {
    bot.canvas.scrollIntoView({ block: "center" });
  }
</script>

<BloubBot
  bind:this={bot}
  material={flat}
  class="agent-avatar"
  style="background-color: #eef2ff"
/>

<button onclick={findAvatar}>Find avatar</button>`,
  level: `<script lang="ts">
  import { BloubBot, flat } from "@meowsora/bloub-svelte";

  let { level }: { level?: number } = $props();
</script>

<BloubBot
  material={flat}
  state="speak"
  {level}
  size={96}
/>`,
  speech: `<script lang="ts">
  import { BloubBot, flat } from "@meowsora/bloub-svelte";

  type ReplyProps = {
    time: number;
    level: number;
    ended: boolean;
  };

  let { time, level, ended }: ReplyProps = $props();

  const accents = [2.29, 3.94, 6.46];
  const secondSentence = 3.12;
</script>

<BloubBot
  material={flat}
  state="speak"
  expression={time < secondSentence ? "concern" : "smile"}
  {level}
  speech={{ time, accents, ended }}
/>`,
  controls: `<script lang="ts">
  import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-svelte";

  let bot: AvatarHandle;
  let paused = $state(false);

  function replay() {
    paused = false;
    bot.replay();
  }
</script>

<BloubBot
  bind:this={bot}
  material={flat}
  state="think"
  {paused}
/>

<button
  disabled={paused}
  onclick={() => bot.play("wink")}
>
  Wink
</button>

<button
  onclick={() => {
    paused = !paused;
  }}
>
  {paused ? "Resume" : "Pause"}
</button>

<button onclick={replay}>Replay</button>`,
  render: `<script lang="ts">
  import { BloubBot, flat, type RenderStatus } from "@meowsora/bloub-svelte";

  let status = $state<RenderStatus>();
</script>

{#if status === "unavailable" || status === "error"}
  <span>Preview unavailable</span>
{:else}
  <BloubBot
    material={flat}
    size={80}
    onRenderStatus={(next) => {
      status = next;
    }}
  />
  {#if status === "lost"}
    <span>Recovering…</span>
  {/if}
{/if}`,
  shapes: `<script lang="ts">
  import { BloubBot, flat, type ShapeId } from "@meowsora/bloub-svelte";

  let { id }: { id: ShapeId } = $props();
</script>

<BloubBot
  material={flat}
  shape={id}
  expression="smile"
/>`,
  colors: `<script lang="ts">
  import { BloubBot, flat, type Theme } from "@meowsora/bloub-svelte";

  let { theme }: { theme: Theme } = $props();
</script>

<div data-theme={theme}>
  <BloubBot
    material={flat}
    shape="cloud"
    {theme}
    size={96}
  />
</div>`,
  custom: `<script lang="ts">
  import { BloubBot, type AvatarHandle } from "@meowsora/bloub-svelte";

  import { aurora, float, mellow, petal, shy } from "./character";

  let bot: AvatarHandle;
  const material = aurora.with({ strength: 0.7 });
</script>

<BloubBot
  bind:this={bot}
  size={${demoSize}}
  shape={petal}
  expression={mellow}
  state={float}
  follow
  {material}
/>

<button onclick={() => bot.play(shy, "left")}>Bow left</button>`,
};

export { svelte };
