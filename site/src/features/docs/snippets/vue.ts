import { demoSize } from "@/constants";

const vue = {
  component: `<script setup lang="ts">
import { BloubBot, flat } from "@meowsora/bloub-vue";

defineProps<{ isThinking: boolean }>();
</script>

<template>
  <BloubBot
    :material="flat"
    shape="cloud"
    :size="128"
    :state="isThinking ? 'think' : 'idle'"
  />
</template>`,
  props: `<script setup lang="ts">
import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-vue";
import { useTemplateRef } from "vue";

const bot = useTemplateRef<AvatarHandle>("bot");

function findAvatar() {
  bot.value?.canvas.scrollIntoView({ block: "center" });
}
</script>

<template>
  <BloubBot
    ref="bot"
    :material="flat"
    class="agent-avatar"
    :style="{ backgroundColor: '#eef2ff' }"
  />

  <button @click="findAvatar">Find avatar</button>
</template>`,
  level: `<script setup lang="ts">
import { BloubBot, flat } from "@meowsora/bloub-vue";

defineProps<{ level?: number }>();
</script>

<template>
  <BloubBot
    :material="flat"
    state="speak"
    :level="level"
    :size="96"
  />
</template>`,
  speech: `<script setup lang="ts">
import { BloubBot, flat } from "@meowsora/bloub-vue";

defineProps<{
  time: number;
  level: number;
  ended: boolean;
}>();

const accents = [2.29, 3.94, 6.46];
const secondSentence = 3.12;
</script>

<template>
  <BloubBot
    :material="flat"
    state="speak"
    :expression="time < secondSentence ? 'concern' : 'smile'"
    :level="level"
    :speech="{ time, accents, ended }"
  />
</template>`,
  controls: `<script setup lang="ts">
import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-vue";
import { ref, useTemplateRef } from "vue";

const bot = useTemplateRef<AvatarHandle>("bot");
const paused = ref(false);

function replay() {
  paused.value = false;
  bot.value?.replay();
}
</script>

<template>
  <BloubBot
    ref="bot"
    :material="flat"
    state="think"
    :paused="paused"
  />

  <button
    :disabled="paused"
    @click="bot?.play('wink')"
  >
    Wink
  </button>

  <button @click="paused = !paused">
    {{ paused ? "Resume" : "Pause" }}
  </button>

  <button @click="replay">Replay</button>
</template>`,
  render: `<script setup lang="ts">
import { BloubBot, flat, type RenderStatus } from "@meowsora/bloub-vue";
import { ref } from "vue";

const status = ref<RenderStatus>();
</script>

<template>
  <span v-if="status === 'unavailable' || status === 'error'">
    Preview unavailable
  </span>

  <BloubBot
    v-else
    :material="flat"
    :size="80"
    @render-status="status = $event"
  />

  <span v-if="status === 'lost'">Recovering…</span>
</template>`,
  shapes: `<script setup lang="ts">
import { BloubBot, flat, type ShapeId } from "@meowsora/bloub-vue";

defineProps<{ id: ShapeId }>();
</script>

<template>
  <BloubBot
    :material="flat"
    :shape="id"
    expression="smile"
  />
</template>`,
  colors: `<script setup lang="ts">
import { BloubBot, flat, type Theme } from "@meowsora/bloub-vue";

defineProps<{ theme: Theme }>();
</script>

<template>
  <div :data-theme="theme">
    <BloubBot
      :material="flat"
      shape="cloud"
      :theme="theme"
      :size="96"
    />
  </div>
</template>`,
  custom: `<script setup lang="ts">
import { BloubBot, type AvatarHandle } from "@meowsora/bloub-vue";
import { useTemplateRef } from "vue";

import { aurora, float, mellow, petal, shy } from "./character";

const bot = useTemplateRef<AvatarHandle>("bot");
const material = aurora.with({ strength: 0.7 });
</script>

<template>
  <BloubBot
    ref="bot"
    :size="${demoSize}"
    :shape="petal"
    :expression="mellow"
    :state="float"
    follow
    :material="material"
  />

  <button @click="bot?.play(shy, 'left')">Bow left</button>
</template>`,
};

export { vue };
