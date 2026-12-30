import type { ActionDirection, ActionId, AvatarOptions } from "@meowsora/bloub-react";

import type { Examples } from "./code";

const helpers = {
  shape: "defineShape",
  color: "defineColor",
  expression: "defineExpression",
  state: "defineState",
  material: "defineMaterial",
  action: "defineAction",
} as const;

interface Definition {
  prop: keyof typeof helpers;
  name: string;
  source: string;
}

interface ExampleOptions {
  definition?: Definition;
  action?: ActionId;
  direction?: ActionDirection | undefined;
}

function literal(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(literal).join(", ")}]`;
  }
  if (value && typeof value === "object") {
    const fields = Object.entries(value).map(([key, field]) => `${key}: ${literal(field)}`);
    return `{ ${fields.join(", ")} }`;
  }

  return JSON.stringify(value);
}

function playExamples(action: ActionId | Definition, direction?: ActionDirection): Examples {
  const value = typeof action === "string" ? literal(action) : action.name;
  const args = direction ? `${value}, "${direction}"` : value;

  return {
    vanilla: `bot.play(${args});`,
    react: `bot.current?.play(${args});`,
    vue: `bot.value?.play(${args});`,
    svelte: `bot?.play(${args});`,
    solid: `bot?.play(${args});`,
  };
}

function avatarExamples(
  { material, ...options }: Partial<AvatarOptions>,
  example: ExampleOptions = {},
): Examples {
  const { definition, direction } = example;
  const action = definition?.prop === "action" ? definition : example.action;
  const helper = definition && helpers[definition.prop];
  const imports = ["BloubBot", material?.name, helper, action && "type AvatarHandle"]
    .filter(Boolean)
    .join(", ");
  const source = definition ? "\n\n" + definition.source : "";
  const indented = source.replace(/^./gm, "  $&");
  const fields = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ({ name, code: literal(value), value }));

  if (material) {
    fields.unshift({ name: "material", code: material.name, value: undefined });
  }
  if (definition && definition.prop !== "action") {
    fields.unshift({ name: definition.prop, code: definition.name, value: undefined });
  }

  function attributes(indent: string, vue = false) {
    return fields
      .map(({ name, value, code }) => {
        if (value === true) {
          return name;
        }
        if (typeof value === "string") {
          return `${name}=${code}`;
        }
        if (vue) {
          return code.includes('"') ? `:${name}='${code}'` : `:${name}="${code}"`;
        }
        return `${name}={${code}}`;
      })
      .join("\n" + indent);
  }

  const js = fields.map(({ name, code }) => `${name}: ${code},`).join("\n  ");
  const coreImport =
    helper && helper !== "defineMaterial"
      ? `import { ${helper} } from "@meowsora/bloub-core";\n`
      : "";
  const player = ["mountAvatar", material?.name, helper === "defineMaterial" && helper]
    .filter(Boolean)
    .join(", ");
  const vanilla = `${coreImport}import { ${player} } from "@meowsora/bloub-core/player";${source}

const canvas = document.createElement("canvas");
document.body.append(canvas);

const bot = mountAvatar(canvas, {
  ${js}
});`;

  if (!action) {
    const jsx = `export const Avatar = () => (
  <BloubBot
    ${attributes("    ")}
  />
);`;

    return {
      vanilla,
      react: `import { ${imports} } from "@meowsora/bloub-react";${source}

${jsx}`,
      solid: `import { ${imports} } from "@meowsora/bloub-solid";${source}

${jsx}`,
      vue: `<script setup lang="ts">
import { ${imports} } from "@meowsora/bloub-vue";${source}
</script>

<template>
  <BloubBot
    ${attributes("    ", true)}
  />
</template>`,
      svelte: `<script lang="ts">
  import { ${imports} } from "@meowsora/bloub-svelte";${indented}
</script>

<BloubBot
  ${attributes("  ")}
/>`,
    };
  }

  const play = playExamples(action, direction);
  const label = typeof action === "string" ? action : action.name;
  const jsxProps = attributes("        ");

  return {
    vanilla: `${vanilla}

const button = document.createElement("button");
button.textContent = "${label}";
button.onclick = () => ${play.vanilla}
document.body.append(button);`,
    react: `import { useRef } from "react";
import { ${imports} } from "@meowsora/bloub-react";${source}

export function Assistant() {
  const bot = useRef<AvatarHandle>(null);

  return (
    <>
      <BloubBot
        ref={bot}
        ${jsxProps}
      />

      <button
        onClick={() => {
          ${play.react}
        }}
      >
        ${label}
      </button>
    </>
  );
}`,
    solid: `import { ${imports} } from "@meowsora/bloub-solid";${source}

export function Assistant() {
  let bot: AvatarHandle | undefined;

  return (
    <>
      <BloubBot
        ref={(handle) => {
          bot = handle;
        }}
        ${jsxProps}
      />

      <button
        onClick={() => {
          ${play.solid}
        }}
      >
        ${label}
      </button>
    </>
  );
}`,
    vue: `<script setup lang="ts">
import { useTemplateRef } from "vue";
import { ${imports} } from "@meowsora/bloub-vue";${source}

const bot = useTemplateRef<AvatarHandle>("bot");

function trigger() {
  ${play.vue}
}
</script>

<template>
  <BloubBot
    ref="bot"
    ${attributes("    ", true)}
  />

  <button @click="trigger">${label}</button>
</template>`,
    svelte: `<script lang="ts">
  import { ${imports} } from "@meowsora/bloub-svelte";${indented}

  let bot: AvatarHandle;
</script>

<BloubBot
  bind:this={bot}
  ${attributes("  ")}
/>

<button
  onclick={() => {
    ${play.svelte}
  }}
>
  ${label}
</button>`,
  };
}

export { avatarExamples, playExamples };
