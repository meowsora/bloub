# Bloub Core architecture

`@meowsora/bloub-core` exposes `createEngine`, appearance presets, and motion definitions.
Call `engine.sample(now)` with a timestamp in seconds to get a `Frame`. This entry point must
compile and run without the DOM, a browser clock, or WebGL.

`@meowsora/bloub-core/player` exposes `mountAvatar`, playback controls, and WebGL 2 materials.
Vanilla apps call `mountAvatar` directly. The React, Vue, Svelte, and Solid packages depend
on Core. Each `BloubBot` instance manages one canvas and releases its player on unmount.
See the [package guide](README.md) for usage.

## Dependency rules

Each module in `src/` may import directly from the dependencies listed below.
`tests/unit/architecture.test.ts` reads this table and rejects any other import.

| Module                                    | May depend on                                                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `constants`, `math`, `validation`, `warn` | No internal dependencies                                                                                                          |
| `geometry/`                               | `constants`, `math`, `validation`                                                                                                 |
| `frame`                                   | Types from `geometry`                                                                                                             |
| `hex`                                     | Types from `frame`                                                                                                                |
| `catalog/`                                | `constants`, `geometry`, `frame`, `hex`, `validation`                                                                             |
| `motion/`                                 | `catalog`, `constants`, `geometry`, `math`, `validation`                                                                          |
| `animation/`                              | `motion`, `catalog`, `constants`, `geometry`, `frame`, `math`, `validation`                                                       |
| `webgl/`                                  | `frame`, `hex`, `constants`, types from `geometry` and `motion`                                                                   |
| `materials/`                              | `frame`, `constants`, `geometry`, `math`, `webgl`                                                                                 |
| `player/`                                 | `animation`, `catalog`, `constants`, `frame`, `materials`, `math`, `motion`, `validation`, `warn`, `webgl`, types from `geometry` |
| `index.ts`                                | `animation`, `motion`, `catalog`, `geometry`, `frame`                                                                             |

- Keep the file and module graphs acyclic, including type queries, dynamic imports and re-exports.
  Import definitions directly. Internal modules must never import a public entry point, generated
  output or a framework adapter.
- Within `player/`, only `sampler.ts` may import `animation/playback.ts`. The engine and renderer share
  the types in `frame.ts`. WebGL must have no runtime dependency on `animation`, `catalog` or `motion`.
- `motion/registry.ts` collects the clips in `motion/states/` and `motion/actions/`. Each
  concrete clip describes its own timing and can use shared pose helpers. A clip may import
  another one only to declare it as its voice accent.
- Lower layers read what a clip or expression declares. They must never branch on the ID of a
  state or action.
- The player and framework entry points re-export `flat`, `plush`, `sticker` and `matrix` from
  separate modules. Each material carries its factory and pointer policy. Keep concrete materials
  out of the player implementation so bundlers can remove unused renderers and shaders.
  Browser APIs belong in `player/`, `webgl/` and material implementations.

## From options to a frame

1. `catalog/` resolves colors, shapes and expressions. TypeScript checks IDs, callbacks,
   mutually exclusive inputs and read-only data. Runtime checks cover numeric ranges,
   color and path syntax, and timing. Custom definitions carry their own data and style.
   Each preset expression declares its action duration, travel and eyelid shape in
   `catalog/expressions.ts`. Custom expressions inherit them. Clips list the expressions that
   perform them with restraint, and keep one-off flourishes next to the motion they change.
2. `motion/clip.ts` wraps continuous loops and clamps one-shot actions. State posters are
   offsets in seconds. For actions, `posterFor(face)` uses the same timing as `durationFor(face)`.
3. `animation/engine.ts` and `player/sampler.ts` feed resolved
   values to `animation/playback.ts`, which blends the loop and expression before applying a
   action. Each action keeps the direction, style and duration chosen at its trigger.
4. `animation/snapshot.ts` blends poses and fits the result to the current silhouette once.
   The body transform and eye projection use the same shape and clearance. Optical sizing
   uses the final transform. A headless caller can draw the resulting `Frame` directly.

The caller supplies nondecreasing times. Shape, resting gaze and expression each have their
own transition. Changing `view` leaves the loop and blink timing intact. An outgoing loop
keeps moving with its last voice sample during a normal fade. Each new loop starts a
fresh envelope at the state's filter rate. The player supplies the new level. The headless
engine keeps the last requested level. After the first input, clearing the level fades the
loop to silence. Interruptions hold the visible stance and eye shape.
When a state change interrupts a captured expression, the new state's entry duration
controls the whole transition. A zero duration immediately discards the old pose.
The captured gaze follows changes in the underlying direction, including view edits while
paused. The current silhouette always determines the final fit.

Validate weights and ground targets at the authoring boundary. Easing weights stay in the
unit interval. Body fitting checks that the composed stance has finite values and positive
dimensions. Fit the outline after zoom and vertical shift. Scale it down uniformly only if
translation cannot bring the full outline inside the canvas.

The first action layers directly over a moving loop, including during a state or face
transition. A replacement blends from the visible pose once, even when a state change
has already captured the outgoing action. Grounded actions anchor to the fitted
bottom of the live loop. Both fits include the same pointer translation and tilt. Actions
inherit the loop's grounding. Numeric targets ease in and out with the action.
Custom actions reach their ground target independently of body takeover.

A state's `voice` declares the rate of its level filter and an optional accent action. Both
`speak` and custom states can use timed emphasis, in the player and the headless engine.
`animation/speech.ts` compares the audio clock with sorted accent times. Timed accents use
the same clock through recovery. Ordinary actions and the loop keep their display clock.
Ignore backward clock corrections up to 1/30 s. Larger rewinds start a new pass. A forward
seek skips expired accents. Manual actions take priority over new accents. A paused clock
holds the accent and its blink protection. When `speech.ended` is true, the display clock
finishes it and the player fades the level to zero.

Entering a state interrupts an action. Sleep ignores new triggers. A protected interval
skips blinks that start inside it and lets an earlier blink finish. Each loop in
`animation/loop.ts` keeps its own history for one cycle, since blinks fit within a cycle.
Leaving a loop cancels future protection without restarting skipped blinks.
See [Combining animations](https://bloub.meowsora.com/docs/compose/) to compare a loop with and without an action.

## Drawing contract

`Frame` contains `transform`, `body.radii` and `eyes`. Each eye supplies a center, dimensions,
a local basis and a projected path in body space. Apply the same transform to the body and eyes.
All frame coordinates must be finite. Colors, time and pointer contact travel separately.

- Lengths use the reference circle's radius. Positive x points right and positive y points down.
  Gaze and eye tilt use degrees. `transform.roll` is clockwise in radians.
- Each outline has `RADIAL_SAMPLES` (512) radii, clockwise from positive x. Each eye uses
  eight cubic curves sampled at `PATH_POINTS` (80) points in total. Geometry and GLSL share
  the same constants. Preset tests verify the buffer sizes.
- Treat shared outlines, palettes and expressions as read-only. Raw geometry is sampled
  once per object. Create a new object to change it. Resolve optional eye fields before
  blending, posing or projecting a face.
- Normalize the visible and clearance profiles of presets and custom shapes on the same
  angular grid. Reject empty, negative or non-finite radii and nonpositive zoom. The
  resampled body must keep at least one positive radius. Default `faceY` and `travel`
  independently. Derive clearance only when `safeRadii` is absent.
- Presets and custom paths share the parser in `geometry/path.ts`. It accepts one closed contour
  with absolute `M`, `L`, `H`, `V`, `C` and `Z` commands. Fit the `viewBox` before measuring radii
  and reject contours that miss its center.
- At each projected point, compare the distance from the origin to both profiles. Apply the
  tightest radial limit to the pair and their displacement. This keeps both eyes inside
  concave shapes. A zero limit leaves no room to draw eyes.
- Apply optical sizing once using `sample(now, size)` for animation or `expressionAt` for a
  fixed face. At 80 projected CSS pixels open eyes gain 12% in both dimensions before fitting.
  Wide lids gain proportionally more thickness. Curved lids retain their rise-to-chord ratio.

## Player lifecycle

`player/options.ts` treats each update as a full replacement. It compares colors by value
and other object inputs by reference. The scene is reused across audio, pointer, pause and
listener updates. Changing only `view` redirects the gaze without restarting the expression
transition.

`player/mount.ts` owns the pointer, observers and device connection. `scheduler.ts` shares
one display callback across mounts. A single phase describes each player:

| Phase       | Meaning                                                      |
| ----------- | ------------------------------------------------------------ |
| `idle`      | Waiting for the next frame, including while paused or hidden |
| `drawing`   | Sampling and drawing. Requests wait until the frame finishes |
| `lost`      | Waiting for the WebGL context to return                      |
| `error`     | Stopped after a failure. Any update starts another try       |
| `destroyed` | Released for good                                            |

Each tick uses one scene, including its listeners. The frame settles before the host hears
about its status, so calls inside a status callback apply immediately. The mount keeps the
latest eligible action across same-frame updates to states that accept actions. Pause, hiding
the canvas, context loss or entering a state that rejects actions clears that slot. A later
`play()` uses the latest requested options, even during a pose or draw callback.

`pacer.ts` thins out display frames for `maxFps`. A skipped frame does nothing, so the clock,
queued action and pointer input carry over to the next draw. Stopping resets the pacer, so the
first frame after any interruption draws at once. A resized buffer resets it too.

`sampler.ts` advances the playback clock and keeps only successful samples for transitions.
A trigger and its first frame share the same base pose. Pointer tracking retains the last
position and reads layout only when the state follows the pointer or the material needs contact.

| Event                                                     | Behavior                                                                                                  |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Pause during playback                                     | Hold the current time and stop pointer tracking. Level changes alone do not draw.                         |
| Mount paused or change state while paused                 | Draw the state's poster independently of audio.                                                           |
| Change a paused appearance                                | Update at the held time. Preserve state transition progress.                                              |
| Play                                                      | Start the latest eligible action on the next sample. Hidden, paused and sleeping players ignore requests. |
| Hide the document, leave the viewport or lose the context | Stop the subscription. Resume when visible and ready, excluding suspended time.                           |
| Destroy                                                   | Cancel pending work, disconnect observers, release input and detach the device. Repeated calls are safe.  |

## Materials and WebGL

The player draws the scene's material directly. A creation or draw failure stops playback
and reports `error`. The next update retries. `onMaterialError` identifies the material and
phase, including failures during cleanup.

A preset passes through the material before drawing, so each finish can tune it. A custom color
pair reaches every material unchanged. The host owns light and dark themes.

`webgl/device.ts` uses `OffscreenCanvas` to share one WebGL 2 device per document. The
player reports `unavailable` if the canvas already has another drawing context. Releasing
the last canvas frees the device and its GPU resources. Each connection owns one material
instance. Parameter changes reuse it. Factory changes start a new instance.
`webgl/renderer.ts` shares programs by factory until the last instance is released. It then
runs the cleanups registered by the factory in reverse order, as it does if creation fails.
Factories never dispose resources themselves. Context loss discards GPU resources and
instances. Restoration redraws the current scene.

A custom factory is synchronous. `webgl/boundary.ts` restores the renderer's GL state around
trusted callbacks. `paint.body` and `paint.eyes` draw the current frame. Each defaults to its own
color in the current palette. The flat material uses the same helpers. See the
[`defineMaterial` reference](https://bloub.meowsora.com/docs/define-material/).

### Plush

All sizes and shapes share one mipmapped coat per device. The bake programs and offscreen
target are released after the first bake. Projected CSS size controls guard length, spread,
bend, density and lighting. Device pixels determine strand width, filtering and coverage.
Fade in a stable prefix of roots to preserve strand placement across resizes. For tiny
silhouettes, calculate coverage from the disk boundary to avoid coarse mipmap artifacts.

**Plush color.** The coat and live strands share `dyeFiber` in
`lighting.glsl.ts`. The shader receives the same display RGB as flat. Roll off broad highlights before adding fiber relief. Reserve enough tonal
range for that relief even on black and white.

As the spread between the highest and lowest dye channels grows, increase light and fiber
contrast together and ease off the shadow chroma gain. Scale the RGB offset from gray to
fit the available gamut at the new luma. To recover chroma lost in this step, apply
`x + k x (1 − x)` to each channel. The pivot is halfway between the dye's luma and the
midpoint of its RGB range. Dye channels above the pivot get positive `k`, those below it
get negative `k`. The luma-weighted channel headroom controls the strength. Keeping
`|k| < 1` preserves both endpoints and the order of tones within each channel. Neutral
dyes bypass the curve.

Draw the two felt eyes over the finished coat. Each eye computes coverage from its projected path
at output resolution. Its grain follows the eye in local coordinates and fades at the edge.
Keep the grain out of the coverage calculation so it cannot move the contour during a breath.

**Plush surface.** Each of the 512 RGBA32F samples stores the exact radius, smoothed
angular slope, smoothed radius and inward curvature compressed to an occlusion weight.
Three circular box filters smooth the surface in linear time. Only the exact radius controls
coverage, the inverse mappings between disk and body, and the projected floor. Reuse the
profile for the same immutable radii and update the floor as the body turns.

The coat and guard hairs evaluate a continuous dome from the filtered radius and slope.
In body coordinates, set `q = |p|² / R²` for smoothed radius `R`. Squared normalized height
is `(1 - q) / (1 + |p|² - q)` inside the dome. Its analytic normal drives light and the
change in strand direction from the original disk. Soften grazing angles at the fringe
and fade concavity toward the center. This evaluation needs no additional render target.
Offscreen passes restore the default target, viewport and shared draw state.

### Sticker and matrix

Both finishes measure the distance to nearby segments of the contour to keep the border
width consistent on steep edges. Scale the body and eyes together while keeping the
animation's translation in canvas coordinates.

**Sticker.** Project the outline and both eyes onto the crease normal. Limit the depth of
the curl so its tip clears the eyes. The corner wraps half a turn around a cylinder. Unroll each
fragment to its place on the flat sheet to sample the front and back of the same contour, so
the uncurled corner always completes the outline. The player clock drives the highlights and corner.
Presets print the eyes in the outline ink. Custom eyes use their own color.

**Matrix.** The eye color lights the diodes. The body color tints the casing and the glass. Raise
dark eyes to a minimum brightness and cap the luma of the glass so the lights stay readable.
Presets light the eyes in the body color over a near-black panel. Keep the grid in body coordinates so the casing and lights move together.
The CSS size determines the pitch, approaching 56 columns per reference diameter at large
sizes. The pixel footprint controls antialiasing. At icon sizes, blend the lit dots into
the continuous eye paths. Clamp the metal highlights before premultiplying by coverage.
