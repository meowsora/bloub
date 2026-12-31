<script module lang="ts">
  import type { ActionDirection, ActionValue } from "@meowsora/bloub-core";
  import { DEFAULT_SIZE, mountAvatar } from "@meowsora/bloub-core/player";
  import type { AvatarOptions, MountedAvatar } from "@meowsora/bloub-core/player";
  import { onDestroy } from "svelte";
  import type { HTMLCanvasAttributes } from "svelte/elements";

  /** Avatar options and canvas styles. */
  export type BloubBotProps = AvatarOptions & Pick<HTMLCanvasAttributes, "class" | "style">;
</script>

<script lang="ts">
  const props: BloubBotProps = $props();
  const side = $derived((props.size ?? DEFAULT_SIZE) + "px");
  let canvas: HTMLCanvasElement;
  let player: MountedAvatar | undefined;

  $effect(() => {
    const options = { ...props };
    delete options.class;
    delete options.style;

    if (player) {
      player.update(options);
    } else {
      player = mountAvatar(canvas, options);
    }
  });

  onDestroy(() => player?.destroy());

  /** Trigger a one-shot gesture. */
  function play(action: ActionValue, direction?: ActionDirection) {
    player?.play(action, direction);
  }

  export { canvas, play };
</script>

<canvas
  bind:this={canvas}
  class={props.class}
  style={props.style}
  style:width={side}
  style:height={side}
></canvas>
