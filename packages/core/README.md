# @meowsora/bloub-core

Sample Bloub animations at any time in JavaScript or TypeScript. The engine returns geometry for a custom renderer and runs in both browsers and Node.js.

```sh
npm install @meowsora/bloub-core@next
```

## Sample a frame

Start a wink at one second and sample the pose half a second later.

```ts
import { createMotion, enterState, sampleMotion } from '@meowsora/bloub-core'

const idle = createMotion({ state: 'idle' })
const wink = enterState(idle, 'wink', 1)

const frame = sampleMotion(wink, 1.5)
const { bodyPath, eyes } = frame
```

Pass times in seconds on the same timeline to every function. A motion is an immutable value. `enterState`, `setShape`, `setExpression`, and `setLook` return a new one, and sampling the same motion at the same time always returns the same frame. Use `isSettled(motion, now)` to find out when its transitions have finished.

The returned `BotFrame` includes the SVG body path, eyes, particles, orbit paths, and notification badge. Your renderer decides when to sample the next frame.

## Build a sequence

Use `makeBlock(state)` for a state’s default duration or supply your own duration in seconds. `blockAt` locates a time within a repeating sequence.

```ts
import { blockAt, makeBlock, totalDuration } from '@meowsora/bloub-core'

const cycle = [makeBlock('idle'), makeBlock('thinking'), makeBlock('wink')]
const duration = totalDuration(cycle)
const { index, elapsed } = blockAt(cycle, 0.5)
```

The [avatar packages](https://github.com/meowsora/bloub#choose-a-package) also export the engine and cycle helpers. For a custom integration, `@meowsora/bloub-core/runtime` provides the browser player and SVG rendering functions.

[Animation guide](https://github.com/meowsora/bloub/blob/main/docs/animations.md) · [MIT License](https://github.com/meowsora/bloub/blob/main/LICENSE)
