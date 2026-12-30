# Bloub for Solid

`BloubBot` renders an animated avatar for an AI agent. It requires `solid-js` `^2.0.0`, `@solidjs/web` `^2.0.0`, WebGL 2, and `OffscreenCanvas`.

```sh
pnpm add @meowsora/bloub-solid
```

## Show the agent’s activity

The example sets `state` to `"think"` when `isThinking` is true and `"idle"` otherwise. Click **Wink** to play a gesture without changing the state.

```tsx
import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-solid";

export function AgentAvatar(props: { isThinking: boolean }) {
  let bot: AvatarHandle | undefined;

  return (
    <>
      <BloubBot
        ref={(handle) => {
          bot = handle;
        }}
        material={flat}
        shape="cloud"
        size={128}
        state={props.isThinking ? "think" : "idle"}
      />

      <button type="button" onClick={() => bot?.play("wink")}>
        Wink
      </button>
    </>
  );
}
```

Read `props.isThinking` in JSX so Solid tracks changes. The `ref` callback stores the avatar handle in `bot`. Call `bot?.replay()` to restart the animation.

Explore the [avatar options](https://bloub.meowsora.com/docs/options/) and [playback controls](https://bloub.meowsora.com/docs/controls/).

## License

[MIT](https://github.com/meowsora/bloub/blob/main/LICENSE)
