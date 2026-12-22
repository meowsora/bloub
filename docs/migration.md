# Upgrade a React app from Bloub 2.x to 3.0

The package name `@meowsora/bloub` now belongs to the vanilla JavaScript API. The React components moved to `@meowsora/bloub-react`. Avatars that only set an appearance and a `state` keep their JSX. Cycles, frozen cycles, and playback refs have a [smaller API](#3-update-playback-code).

## 1. Replace the dependency

```sh
npm uninstall @meowsora/bloub
npm install @meowsora/bloub-react@next
```

## 2. Update imports

Change the package name wherever you import components, presets, helpers, or TypeScript types. Keep the `/plush` suffix for textured avatars.

```diff
- import { BloubBot, makeBlock } from '@meowsora/bloub'
- import type { BloubBotRef } from '@meowsora/bloub'
- import { PlushBot } from '@meowsora/bloub/plush'
+ import { BloubBot, makeBlock } from '@meowsora/bloub-react'
+ import type { BloubBotRef } from '@meowsora/bloub-react'
+ import { PlushBot } from '@meowsora/bloub-react/plush'
```

If you use TypeScript’s `exactOptionalPropertyTypes`, you can now pass `undefined` to optional avatar props. When forwarding those props to a component that requires a value for every key present, omit keys whose value is `undefined`.

## 3. Update playback code

Skip this step if you do not use `cycle`, `playing`, `gaze`, playback callbacks, or a ref.

| Bloub 2.x                                           | Bloub 3.0                                                                                           |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `<BloubBot playing />`                              | Pass the built-in sequence with `cycle={defaultCycle().blocks}`.                                    |
| `state` together with `cycle`                       | Pass one of them. `state` takes priority.                                                           |
| `block` and `elapsed`                               | Set `initialPhase` for the start and call `seek(index, offset)` to jump.                            |
| `onBlockChange(index)`, `onStateChange(state)`      | `onBlockChange({ index, offset, state })`, which does not run on mount.                             |
| `onElapsedChange(seconds)`                          | Call `position()` on the ref when you need the progress.                                            |
| `renderAt(seconds)`                                 | Set `frozenAt`.                                                                                     |
| `frozenAt` within the current block of a cycle      | Measure from the start of the cycle. Add `offsetOf(cycle, index)`.                                  |
| Resuming a block where `playing={false}` stopped it | Time in the block keeps passing while stopped, together with its animation.                         |
| A new `gaze` function restarts the script           | Change `gazeKey` to restart it.                                                                     |
| `new BotEngine()`, `setState()` and `sample()`      | [`createMotion()`, `enterState()` and `sampleMotion()`](../packages/core/README.md#sample-a-frame). |

```diff
- <BloubBot ref={bot} playing onStateChange={setState} />
+ <BloubBot ref={bot} cycle={blocks} playing onBlockChange={({ state }) => setState(state)} />

- bot.current.renderAt(1.5)
+ <BloubBot cycle={blocks} frozenAt={1.5} />
```

## 4. Update any texture copy step

If your build copies WebP files for [server-rendered plush characters](./ssr.md#hosting-textures), change the source directory in that step.

```diff
- node_modules/@meowsora/bloub/dist/plush/assets/
+ node_modules/@meowsora/bloub-react/dist/plush/assets/
```

Keep the destination directory and `assetBase` unchanged. If your bundler handles the textures, you can skip this step.

See the [React guide](../packages/react/README.md) for complete examples of both styles.
