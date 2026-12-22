<script lang="ts">
  import { BloubBot, defaultCycle } from '@meowsora/bloub-svelte'
  import type { BloubBotRef, StateId } from '@meowsora/bloub-svelte'

  const { blocks } = defaultCycle()
  let avatar: BloubBotRef
  let state = $state<StateId>('idle')
</script>

<BloubBot
  bind:this={avatar}
  shape="ghost"
  size={96}
  follow
  cycle={blocks}
  onBlockChange={(position) => state = position.state}
/>
<button onclick={() => avatar.seek(state === 'idle' ? 1 : 0)}>Toggle thinking</button>
<output>{state}</output>
