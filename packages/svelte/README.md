# @meowsora/bloub-svelte

Animated SVG avatars for Svelte. Bind an animation to local state or use `bind:this` to control playback.

[Playground](https://bloub.meowsora.com/) · [Avatar reference](https://github.com/meowsora/bloub/blob/main/docs/avatars.md) · [Server rendering](https://github.com/meowsora/bloub/blob/main/docs/ssr.md) · [MIT License](https://github.com/meowsora/bloub/blob/main/LICENSE)

```sh
npm install @meowsora/bloub-svelte@next
```

## Animate an avatar

Bind the checkbox to `thinking` to drive both avatars. When you check it, the ghost turns into three dots and the octopus shows them above its head.

```svelte
<script lang="ts">
  import { BloubBot } from '@meowsora/bloub-svelte'
  import { PlushBot } from '@meowsora/bloub-svelte/plush'

  let thinking = $state(false)
</script>

<label><input type="checkbox" bind:checked={thinking} /> Thinking</label>
<BloubBot
  shape="ghost"
  color="#7561ee"
  expression="curious"
  size={96}
  state={thinking ? 'thinking' : 'idle'}
  follow
/>
<PlushBot
  shape="octopus"
  color="#17b49a"
  expression="confused"
  size={96}
  state={thinking ? 'thinking' : 'idle'}
/>
```

## Control playback

Pass `cycle` and `playing` to loop a sequence. Pass `onBlockChange` as a callback prop to display the current animation. With `bind:this`, a flat avatar exposes `svg`, `seek`, and `position`. A plush avatar exposes `svg` and `retry`.

```svelte
<script lang="ts">
  import { BloubBot, defaultCycle } from '@meowsora/bloub-svelte'
  import type { BloubBotRef, StateId } from '@meowsora/bloub-svelte'

  const { blocks } = defaultCycle()
  let avatar: BloubBotRef
  let state = $state<StateId>('idle')
</script>

<BloubBot
  bind:this={avatar}
  size={96}
  cycle={blocks}
  playing
  onBlockChange={(position) => state = position.state}
/>
<button type="button" onclick={() => avatar.seek(1)}>Jump to thinking</button>
<output>{state}</output>
```

Use `layer(context, group)` to draw a custom flat layer in the browser. SvelteKit and the Svelte Vite plugin compile the components for your app. A Node.js server can use `render` from `svelte/server` with the package’s server entry.

Explore [shapes and expressions](https://github.com/meowsora/bloub/blob/main/docs/api.md), [animation states and cycles](https://github.com/meowsora/bloub/blob/main/docs/animations.md), and [plush characters](https://github.com/meowsora/bloub/blob/main/docs/plush.md).
