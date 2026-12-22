import { recolor } from './appearance.js'
import type { PlushLook, PlushProps, TextureStatus } from './appearance.js'
import { dotsVisibility } from './effects.js'
import type { Effects } from './effects.js'
import { changeFrame, finalBody, interrupt, textured } from './presentation.js'
import type { Presentation, TexturedBody } from './presentation.js'
import { allEyes, combineStatus, requiredEyes } from './requirements.js'
import { ballRequests } from './scene.js'
import { isFlat, isFrozen, padsFor, settledPose, stateOf, visibleLook } from './stage.js'
import type { Stage } from './stage.js'
import { imageRequest, openWarp } from './textures.js'
import type { TextureRequest, Textures, WarpCanvas } from './textures.js'
import type { TintChoice, Tints } from './tints.js'
import { DEFAULT_TRANSITION } from './transition.js'

/** A body on its way to the screen. */
interface Arrival {
  readonly status: TextureStatus
  readonly requests: readonly TextureRequest[]
  /** What to show once this body and its eyes are ready. */
  readonly next?: Presentation
}

const NOT_COMING: Arrival = { status: 'loading', requests: [] }

function imageRequests(urls: readonly string[]) {
  return urls.map((url) => imageRequest(url))
}

function hasOpenEyes(props: PlushProps) {
  return props.eyeScale !== 0 && stateOf(props) !== 'asleep'
}

/** Textures for the open eyes of a look in its settled pose. */
function openEyes(stage: Stage, look: PlushLook) {
  const { props } = stage
  return hasOpenEyes(props)
    ? requiredEyes(look, padsFor(stateOf(props), look), settledPose(stage, look).pose.eyes)
    : []
}

/** Blend two bodies with WebGL. Images from another origin need its permission first. */
function loadWarp(stage: Stage, from: TexturedBody, url: string, textures: Textures): Arrival {
  const { wanted, attempt, clock } = stage
  const pair = [imageRequest(from.url, 'anonymous'), imageRequest(url, 'anonymous')] as const
  const images = combineStatus(pair.map((request) => textures.status(request, attempt)))

  if (images !== 'ready') {
    return { status: images, requests: pair }
  }

  const to: TexturedBody = { look: wanted, url, crossOrigin: 'anonymous' }
  const request: TextureRequest = {
    key: `warp ${from.look.key} ${wanted.key}`,
    load() {
      const [before, after] = pair.map((image) => textures.read<HTMLImageElement>(image)!)
      return openWarp(before!, after!, from.look.radii, wanted.radii)
    },
  }
  const canvas = textures.read<WarpCanvas>(request)

  return {
    // The images can still be shown directly when WebGL is unavailable.
    status: textures.status(request, attempt) === 'loading' ? 'loading' : 'ready',
    requests: [...pair, request],
    next: canvas
      ? { kind: 'changing', from, to, effect: 'warp', since: clock, warp: { request, canvas } }
      : textured(to),
  }
}

/** Load the requested body. A transition starts only once everything it draws is available. */
function loadBody(
  stage: Stage,
  shown: Presentation,
  choice: TintChoice,
  textures: Textures,
  tints: Tints,
): Arrival {
  const { props, wanted, attempt, clock } = stage
  const tint = wanted.tinted ? tints.read(choice) : { status: 'ready' as const, url: wanted.source }
  const { url } = tint

  if (url === undefined) {
    return { status: tint.status, requests: [] }
  }

  const effect = props.transition ?? DEFAULT_TRANSITION
  const from = shown.kind === 'textured' && !isFrozen(props) ? shown.body : null
  const warp = from && effect === 'warp' ? loadWarp(stage, from, url, textures) : null

  if (warp && warp.status !== 'error') {
    return warp
  }

  const image = imageRequest(url)
  const to: TexturedBody = { look: wanted, url }
  return {
    status: textures.status(image, attempt),
    // Keep the failed images of a warp on record, or they would be loaded over and over.
    requests: [...(warp?.requests ?? []), image],
    next:
      from && effect !== 'warp' && effect !== 'cut'
        ? { kind: 'changing', from, to, effect, since: clock }
        : textured(to),
  }
}

/** Show the last finished color while a color picker is still being dragged. */
function loadPreview(
  { wanted, attempt }: Stage,
  shown: Presentation,
  textures: Textures,
  tints: Tints,
): Arrival {
  const preview = tints.preview()

  if (
    shown.kind !== 'textured' ||
    preview?.source !== wanted.source ||
    preview.ink === shown.body.look.ink
  ) {
    return NOT_COMING
  }

  const image = imageRequest(preview.url)
  return {
    status: textures.status(image, attempt),
    requests: [image],
    next: textured({ look: recolor(wanted, preview.ink), url: preview.url }),
  }
}

/** Stop a running change that no longer leads to a complete, requested avatar. */
function reconsider({ presentation, props, wanted, clock }: Stage, eyes: TextureStatus): Presentation {
  if (presentation.kind !== 'changing') {
    return presentation
  }

  if (presentation.to.look.key !== wanted.key) {
    return interrupt(presentation, clock)
  }

  if (isFrozen(props)) {
    return textured(presentation.to)
  }

  // Eyes can be enabled while a flip is in flight. Keep the last complete avatar.
  const early = !changeFrame(presentation, clock).switched
  return early && eyes !== 'ready' ? textured(presentation.from) : presentation
}

/** List the eyes and balls to load for the visible and the requested look. */
function listParts(stage: Stage) {
  const { props, wanted, clock, effects, motion } = stage
  const frozen = isFrozen(props)
  const state = stateOf(props)
  const looks = [wanted, visibleLook(stage)]
  const orientations = imageRequests(looks.flatMap(allEyes))
  const dots = looks.map((look) => ballRequests(look).dot)
  const badges = looks.map((look) => ballRequests(look).badge)
  const dotted = state === 'thinking' || (!frozen && dotsVisibility(effects.dots, clock) > 0)
  const badged = state === 'notify' || motion.run.state === 'notify'
  const flat = isFlat(stage)
  let eyes: TextureRequest[] = []

  if (frozen) {
    eyes = imageRequests(looks.flatMap((look) => openEyes(stage, look)))
  } else if (hasOpenEyes(props)) {
    eyes = orientations
  }

  return {
    // Tint both colors of a change, so the dots can switch together with the body.
    requests: [...eyes, ...(dotted && !flat ? dots : []), ...(badged && !flat ? badges : [])],
    keep: new Set([...orientations, ...dots, ...badges].map(({ key }) => key)),
  }
}

/** Close the eyes at once if their textures are not there to fade out, as after a still frame. */
function closeMissingEyes(stage: Stage, textures: Textures): Effects {
  const { props, effects, attempt } = stage
  const { zs } = effects
  const fading = zs.on && zs.from !== 1 && props.eyeScale !== 0
  const eyes = imageRequests(allEyes(visibleLook(stage)))
  const missing = eyes.some((request) => textures.status(request, attempt) !== 'ready')
  return fading && missing ? { ...effects, zs: { ...zs, from: 1 } } : effects
}

/** Decide which body to show and what to load for it, from the textures available now. */
function present(stage: Stage, textures: Textures, tints: Tints): Stage {
  const { wanted, attempt } = stage
  const eyes = combineStatus(
    imageRequests(openEyes(stage, wanted)).map((request) => textures.status(request, attempt)),
  )
  const requests: TextureRequest[] = []
  let presentation = reconsider(stage, eyes)
  let body: TextureStatus = 'ready'
  let tint: TintChoice | null = null

  if (finalBody(presentation)?.look.key !== wanted.key) {
    const choice = { source: wanted.source, ink: wanted.ink, attempt }
    const arrival = loadBody(stage, presentation, choice, textures, tints)
    body = arrival.status

    if (body === 'ready' && eyes === 'ready') {
      presentation = arrival.next!
    } else {
      const preview = loadPreview(stage, presentation, textures, tints)
      tint = wanted.tinted ? choice : null
      requests.push(...arrival.requests, ...preview.requests)

      if (preview.status === 'ready' && eyes === 'ready') {
        presentation = preview.next!
      }
    }
  }

  if (presentation.kind === 'changing' && presentation.warp) {
    requests.push(presentation.warp.request)
  }

  const next: Stage = { ...stage, presentation, tint, status: combineStatus([body, eyes]) }
  const parts = listParts(next)
  return {
    ...next,
    effects: closeMissingEyes(next, textures),
    needs: { requests: [...requests, ...parts.requests], keep: parts.keep, attempt },
  }
}

export { present }
