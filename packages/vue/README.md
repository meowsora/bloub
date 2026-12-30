# Bloub for Vue

`BloubBot` renders an animated avatar for an AI agent. It requires Vue `^3.5.2`, WebGL 2, and `OffscreenCanvas`.

```sh
pnpm add @meowsora/bloub-vue
```

## Show the agent’s activity

The example sets `state` to `"think"` when `isThinking` is true and `"idle"` otherwise. Click **Wink** to play a gesture without changing the state.

```vue
<script setup lang="ts">
import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-vue";
import { useTemplateRef } from "vue";

defineProps<{ isThinking: boolean }>();
const bot = useTemplateRef<AvatarHandle>("bot");
</script>

<template>
  <BloubBot
    ref="bot"
    :material="flat"
    shape="cloud"
    :size="128"
    :state="isThinking ? 'think' : 'idle'"
  />

  <button type="button" @click="bot?.play('wink')">Wink</button>
</template>
```

Vue unwraps `bot` in the template. In the script, use `bot.value?.play("wink")` to trigger a gesture or `bot.value?.replay()` to restart the animation.

Explore the [avatar options](https://bloub.meowsora.com/docs/options/) and [playback controls](https://bloub.meowsora.com/docs/controls/).

## License

[MIT](https://github.com/meowsora/bloub/blob/main/LICENSE)
