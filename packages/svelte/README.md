# Bloub for Svelte

`BloubBot` renders an animated avatar for an AI agent. It requires Svelte `^5.56.4`, WebGL 2, and `OffscreenCanvas`.

```sh
pnpm add @meowsora/bloub-svelte
```

## Show the agent’s activity

The example sets `state` to `"think"` when `isThinking` is true and `"idle"` otherwise. Click **Wink** to play a gesture without changing the state.

```svelte
<script lang="ts">
  import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-svelte";

  let { isThinking }: { isThinking: boolean } = $props();
  let bot: AvatarHandle;
</script>

<BloubBot
  bind:this={bot}
  material={flat}
  shape="cloud"
  size={128}
  state={isThinking ? "think" : "idle"}
/>

<button type="button" onclick={() => bot.play("wink")}>Wink</button>
```

Once the component mounts, `bind:this` assigns the avatar handle to `bot`. Use `bot.canvas` to access the canvas or `bot.replay()` to restart the animation.

Explore the [avatar options](https://bloub.meowsora.com/docs/options/) and [playback controls](https://bloub.meowsora.com/docs/controls/).

## License

[MIT](https://github.com/meowsora/bloub/blob/main/LICENSE)
