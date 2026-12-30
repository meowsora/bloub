# Bloub Core

Bloub Core animates AI agent avatars. Use the WebGL 2 player to display an avatar or sample frames with the animation engine for your own renderer.

```sh
pnpm add @meowsora/bloub-core
```

## Display an avatar

The player requires WebGL 2 and `OffscreenCanvas`. Import `flat`, `plush`, `sticker`, or `matrix` from the player and pass it as `material`. You can also pass a material created with `defineMaterial()`.

This Vanilla example starts with an idle cloud. Call `setThinking(true)` when the agent starts thinking and `setThinking(false)` when it finishes. Click the cloud to make it wink.

```js
import { mountAvatar, flat } from "@meowsora/bloub-core/player";

const canvas = document.createElement("canvas");
document.body.append(canvas);

const options = { material: flat, shape: "cloud", size: 128 };
const avatar = mountAvatar(canvas, options);

canvas.onclick = () => avatar.play("wink");

export function setThinking(isThinking) {
  avatar.update({
    ...options,
    state: isThinking ? "think" : "idle",
  });
}

export function dispose() {
  avatar.destroy();
  canvas.remove();
}
```

`avatar.update(options)` replaces the entire configuration. The example spreads `options` into each update to keep the material, shape, and size. Call `dispose()` to release the player’s resources and remove the canvas.

## Sample a frame

Use `createEngine()` to sample frames without a canvas or WebGL. Pass timestamps in seconds, in nondecreasing order.

```js
import { createEngine } from "@meowsora/bloub-core";

const engine = createEngine({ state: "think" });
engine.play("wink", 1);

const frame = engine.sample(1.16, 128);
```

The [frame](https://bloub.meowsora.com/docs/frame/) captures the avatar 160 milliseconds into the wink. The second argument to `sample()` adjusts the eyes for a canvas 128 CSS pixels wide.

See the [player API](https://bloub.meowsora.com/docs/player/) for playback controls and the [engine API](https://bloub.meowsora.com/docs/engine/) for frame timing.

## License

[MIT](https://github.com/meowsora/bloub/blob/main/LICENSE)

The plush material adapts the fiber, lighting, and touch models from `MeowSora/bloub-plush` and `MeowSora/bloub`.
