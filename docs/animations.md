# Animation and playback

Set `state` when the animation follows an event in your app. For example, show `thinking` while a request is pending and return to `idle` when it finishes. To play gestures in a fixed order, give `BloubBot` a [cycle](#flat-animation-cycles).

## Animation states

Both avatars start in `idle`. A gesture stays selected until you choose another state or advance the cycle.

| State                    | Style | What you see                                                                                   |
| ------------------------ | ----- | ---------------------------------------------------------------------------------------------- |
| `idle`                   | Both  | The avatar rests with its selected expression.                                                 |
| `thinking`               | Both  | The flat avatar turns into three pulsing dots. The plush avatar shows the dots above its head. |
| `wink`                   | Both  | One eye closes.                                                                                |
| `wide`                   | Both  | Both eyes open wide.                                                                           |
| `notify`                 | Both  | A blue badge appears.                                                                          |
| `alert`, `exclaim`       | Flat  | The avatar becomes a tilted, shaking exclamation mark or an upright one.                       |
| `sleep`                  | Flat  | The avatar shrinks to a bouncing dot.                                                          |
| `egg`, `hexagon`, `play` | Flat  | The body becomes an egg, a hexagon, or a triangular play button.                               |
| `orbit`, `swirl`         | Flat  | Rings surround a spinning triangle in `orbit` or the selected shape in `swirl`.                |
| `burst`, `comet`         | Flat  | The avatar shrinks and reappears amid particles or comet trails.                               |
| `asleep`                 | Plush | The eyes close and Zs float above the avatar.                                                  |
| `failed`                 | Plush | The avatar shakes its head as it changes to a sad expression.                                  |

The `STATES` array describes each flat animation. Its `baseFace` and `baseBody` flags tell you when the animation uses your selected [expression and shape](./api.md#presets).

## Motion and still frames

Both styles accept these options. Time values are in seconds.

| Prop           | Effect                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `follow`       | Track a mouse or pen in `idle`. Flat avatars can also follow in `swirl`.                                      |
| `paused`       | Stop advancing the cycle and let transitions settle. Pointer tracking can still move the avatar.              |
| `frozenAt`     | Show a fixed pose at a time within the state or cycle. This stops the clock and skips plush body transitions. |
| `initialPhase` | Start at an offset within the state or cycle. Read once on mount and ignored when `frozenAt` is set.          |
| `fps`          | Limit frames per second. Omit it or pass 0 to follow the display refresh rate.                                |
| `autoPause`    | Pause offscreen or in a hidden tab by default. Set to `false` to keep requesting frames.                      |

For a still preview, use `frozenAt`. Zero selects the first frame. `POSES` gives a suggested preview time for each flat state. Pass `undefined` to resume live playback.

```tsx
import { BloubBot, POSES } from '@meowsora/bloub-react'

function WinkPreview({ still }: { still: boolean }) {
  return (
    <BloubBot
      shape="cloud"
      color="#449bee"
      state="wink"
      frozenAt={still ? POSES.wink : undefined}
      size={96}
    />
  )
}

export { WinkPreview }
```

## Flat animation cycles

Pass `cycle` an array of blocks to play several animations in order. Each block has a state and a positive duration in seconds, including the transition into that state. Set `playing` to advance through the blocks on repeat.

This example starts idle, thinks for three seconds, then winks and repeats. `makeBlock` uses the state’s default duration.

```tsx
import { BloubBot, makeBlock } from '@meowsora/bloub-react'

const cycle = [
  makeBlock('idle'),
  {
    state: 'thinking',
    duration: 3,
  },
  makeBlock('wink'),
] as const

function LoopingAvatar() {
  return <BloubBot size={96} cycle={cycle} playing />
}

export { LoopingAvatar }
```

`defaultCycle().blocks` returns the built-in sequence in `SEQUENCE` order. You can include `swirl` in a custom cycle.

Choose either `state` or `cycle`. TypeScript rejects both together. If plain JavaScript passes both, `state` is displayed and the cycle starts from its first block once you clear `state`.

### Playback controls

| Goal                                          | Control                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| Stay on a block while its animation continues | Set `playing` to `false`. Use `paused` to let the motion settle.                        |
| Start partway through the cycle               | Set `initialPhase` to a time in the cycle, such as `offsetOf(cycle, 1) + 0.5`.          |
| Jump to a block                               | Call `seek(index, offset)`. The offset defaults to zero seconds.                        |
| Read the current position                     | Call `position()`. It returns `{ index, offset, state }`, or `null` without a cycle.    |
| Preview a frame                               | Set `frozenAt` to a time in the cycle. Pass `undefined` to return to the live position. |

Access `svg`, `seek`, and `position` on the vanilla instance, through a ref in React, Vue, or Solid, or through `bind:this` in Svelte. For the sequence above, `seek(1, 0.5)` jumps half a second into `thinking`.

The progress of a block and its animation always share one clock. While `playing` is `false`, the current animation runs on, and the avatar moves to the next block as soon as you resume if its time is up.

### Follow the playback position

The avatar calls `onBlockChange({ index, offset, state })` whenever playback, a seek, or an edited cycle enters a block. In Vue templates, listen for `@block-change`. The callback does not run on mount, so read `position()` for the starting block. To draw a progress bar, call `position()` from your own animation frame.

A seek or update inside the callback takes effect after the callback returns. After unmount, saved playback controls have no effect.

### Preview a timeline

`frozenAt` measures time from the start of the cycle and wraps in either direction. It only changes what you see. Playback continues from its own position when you clear it.

With `frozenAt` set, `seek()` changes where playback resumes and leaves the visible frame in place. To build a scrubber, set `frozenAt` while the user drags. On release, call `seek()` with the final position and clear `frozenAt`.

```ts
import { blockAt } from '@meowsora/bloub'

function release(seconds: number) {
  const { index, elapsed } = blockAt(cycle, seconds)
  bot.seek(index, elapsed)
  bot.update({ frozenAt: undefined })
}
```

Use `totalDuration(cycle)` for the timeline length, `offsetOf(cycle, index)` for a block’s start, and `blockAt(cycle, seconds)` to find a position.

### Edit a cycle

In Vue, Solid, and Svelte, the avatar tracks changes to reactive block fields. In React and vanilla JavaScript, pass the edited array with your next update.

- Identical contents and changes to later blocks keep your position.
- A new state in the current block starts that block over.
- A shorter duration carries excess time into the following blocks on the next frame.
- Removing the current block selects the last one that remains.
- An empty cycle displays `idle`. When you add blocks again, playback starts at the first one.

## Custom gaze and rendering

A flat avatar accepts a `gaze` function that maps elapsed seconds to a `Look`. Pass `spinLook` for one full turn. Active pointer tracking takes priority over the script.

The script should only compute a look. Passing a different function continues at the same time, so inline functions are safe in components that render often. Change `gazeKey` to start the script over.

Use `layer` to replace the body, eyes, particles, and badge. The orbit paths still pass behind and in front of your artwork.

| Environment                       | How to draw the layer                                                         |
| --------------------------------- | ----------------------------------------------------------------------------- |
| React                             | Return SVG elements from `layer(context)`.                                    |
| Vue                               | Use the [`layer` slot](../packages/vue/README.md#draw-a-custom-layer).        |
| Vanilla JavaScript, Solid, Svelte | Draw into the persistent SVG group in `layer(context, group)` in the browser. |

The `BotLayerContext` provides `frame()` for geometry, `time()` for the displayed time, and `clock()` for live playback. Use `ink()` for the resolved color and `uid` to give masks and gradients unique IDs. Call `hold(seconds)` to let a transition finish before pausing.

For a custom renderer, [sample the engine directly](../packages/core/README.md#sample-a-frame).
