# Bloub

Bloub provides animated avatars for AI agents. Give each agent a distinct look and show when it’s listening, thinking, or speaking.

[![A flat blue cloud, a plush orange octopus, a holographic ghost sticker, and a matrix avatar with turquoise eyes](.github/bloub.png)](https://bloub.meowsora.com/playground/)

Try it in the [Playground](https://bloub.meowsora.com/playground/). Choose **Cloud** and **Plush**, then drag across the avatar to brush its fur.

## Getting started

Choose one package for your app and follow the [quick start](https://bloub.meowsora.com/docs/start/). The avatar player requires WebGL 2 and `OffscreenCanvas`.

| Integration | Package                                               |
| ----------- | ----------------------------------------------------- |
| Vanilla     | [`@meowsora/bloub-core`](packages/core/README.md)     |
| React       | [`@meowsora/bloub-react`](packages/react/README.md)   |
| Vue         | [`@meowsora/bloub-vue`](packages/vue/README.md)       |
| Svelte      | [`@meowsora/bloub-svelte`](packages/svelte/README.md) |
| Solid       | [`@meowsora/bloub-solid`](packages/solid/README.md)   |

## Usage

This React example maps your app’s `isThinking` flag to the `state` prop. The cloud looks up while the agent thinks.

```jsx
import { BloubBot, flat } from "@meowsora/bloub-react";

export function AgentAvatar({ isThinking }) {
  return (
    <BloubBot material={flat} shape="cloud" size={128} state={isThinking ? "think" : "idle"} />
  );
}
```

Import the materials you use from your package. The four built-in options are `flat`, `plush`, `sticker`, and `matrix`. Bundlers can drop unused materials.

Vue, Svelte, and Solid also use `BloubBot`. For Vanilla, pass the same options to [`mountAvatar`](https://bloub.meowsora.com/docs/player/).

## Documentation

- [Customize an avatar](https://bloub.meowsora.com/docs/options/) with a shape, color, material, and expression.
- Use [`state`](https://bloub.meowsora.com/docs/states/) for ongoing activities and [`play()`](https://bloub.meowsora.com/docs/controls/) for one-time gestures.
- [Browse the API reference](https://bloub.meowsora.com/docs/exports/) for each package’s exports and TypeScript types.

## License

Bloub is licensed under the [MIT License](LICENSE).
