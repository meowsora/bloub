# Bloub for React

`BloubBot` renders an animated avatar for an AI agent. It requires React `^19.0.0`, WebGL 2, and `OffscreenCanvas`.

```sh
pnpm add @meowsora/bloub-react
```

## Show the agent’s activity

The example sets `state` to `"think"` when `isThinking` is true and `"idle"` otherwise. Click **Wink** to play a gesture without changing the state.

```tsx
import { BloubBot, flat, type AvatarHandle } from "@meowsora/bloub-react";
import { useRef } from "react";

export function AgentAvatar({ isThinking }: { isThinking: boolean }) {
  const bot = useRef<AvatarHandle>(null);

  return (
    <>
      <BloubBot
        ref={bot}
        material={flat}
        shape="cloud"
        size={128}
        state={isThinking ? "think" : "idle"}
      />

      <button type="button" onClick={() => bot.current?.play("wink")}>
        Wink
      </button>
    </>
  );
}
```

Once the component mounts, use `bot.current?.canvas` to access the canvas or `bot.current?.replay()` to restart the animation.

Explore the [avatar options](https://bloub.meowsora.com/docs/options/) and [playback controls](https://bloub.meowsora.com/docs/controls/).

## License

[MIT](https://github.com/meowsora/bloub/blob/main/LICENSE)
