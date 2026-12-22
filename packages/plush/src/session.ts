import { HALF_VIEWBOX } from '@meowsora/bloub-core'
import { PIXEL_TOLERANCE, createSession } from '@meowsora/bloub-core/runtime'
import type { Mounting, Model } from '@meowsora/bloub-core/runtime'
import { describeLook } from './appearance.js'
import type { PlushProps } from './appearance.js'
import { drawFrame } from './frame.js'
import { present } from './loading.js'
import { changeFrame, textured, visibleBody } from './presentation.js'
import { allEyes } from './requirements.js'
import type { PlushFrame } from './scene.js'
import {
  UNMOUNTED,
  advanceClock,
  changeProps,
  createStage,
  endTracking,
  isFrozen,
  isResting,
  isTracking,
  matchVisible,
} from './stage.js'
import type { Stage } from './stage.js'
import { createTextures, imageRequest } from './textures.js'
import { createTints } from './tints.js'

/** Imperative controls available through the `PlushBot` ref. `retry` has no effect after unmount. */
interface PlushBotRef {
  /** The mounted root SVG element. */
  readonly svg: SVGSVGElement
  /** Load the requested textures again after `onTextureStatus` has reported an error. */
  retry(): void
}

/** Create a plush avatar. It shares the clock and engine of the flat one and adds textures. */
function createPlushPlayer(initial: PlushProps, assets: Readonly<Record<string, string>>) {
  const textures = createTextures(refresh)
  const tints = createTints(refresh)

  function describe(props: PlushProps) {
    return describeLook(props, assets)
  }

  function refresh() {
    session.change((stage) => settle(stage))
  }

  /** Choose what to show from the available textures, then match the animation to it. */
  function settle(stage: Stage, before = stage): Stage {
    return matchVisible(stage.mounted ? present(stage, textures, tints) : stage, before)
  }

  const model: Model<Stage, PlushFrame> = {
    draw: (stage, before) => drawFrame(stage, textures, before?.frame),
    start: (stage) => settle({ ...stage, mounted: true, presentation: { kind: 'flat' } }),
    stop: (stage) => ({ ...stage, ...UNMOUNTED }),

    tick(stage, seconds, sight) {
      const next = advanceClock(stage, seconds, sight)
      const { presentation, clock } = next

      if (presentation.kind === 'changing' && changeFrame(presentation, clock).finished) {
        return settle({ ...next, presentation: textured(presentation.to) }, stage)
      }

      return matchVisible(next, stage)
    },

    resize(stage, pixels, size) {
      const tolerance = pixels > 0 ? ((2 * HALF_VIEWBOX) / pixels) * PIXEL_TOLERANCE : 0
      const displaySize = size > 0 && Number.isFinite(size) ? size : stage.displaySize
      return tolerance === stage.tolerance && displaySize === stage.displaySize
        ? stage
        : { ...stage, tolerance, displaySize }
    },

    needs(stage) {
      const { props, mounted } = stage
      const live = mounted && !isFrozen(props)
      const tracking = live && isTracking(props)

      return {
        frames: live && (!props.paused || tracking || !isResting(stage)),
        fps: props.fps,
        visibility: live && props.autoPause !== false,
        size: mounted,
        pointer: live && !!props.follow,
        bounds: tracking,
      }
    },

    committed(stage, before) {
      const { needs, tint, props, status } = stage
      const { scene } = session.frame()

      if (scene.kind === 'textured' && scene.body.kind === 'warp') {
        const { canvas, blend } = scene.body
        canvas.draw(blend, Math.round((props.size ?? 2 * HALF_VIEWBOX) * (window.devicePixelRatio || 1)))
      }

      if (needs !== before.needs) {
        textures.sync(needs)
        tints.request(tint)
      }

      if (stage.reporting && (status !== before.status || !before.reporting)) {
        props.onTextureStatus?.(status)
      }
    },
  }

  const session = createSession(createStage(initial, describe), model)

  function update(props: PlushProps) {
    session.change((stage) => {
      const next = changeProps(stage, props, describe)
      return next === stage ? stage : endTracking(settle(next, stage))
    })
  }

  function bind(svg: SVGSVGElement): Mounting {
    const mounting = session.bind(svg)

    return {
      start() {
        mounting.start()

        // The app cannot use its avatar until the constructor or mount call has returned.
        queueMicrotask(() => {
          session.change((stage) =>
            stage.mounted && !stage.reporting ? { ...stage, reporting: true } : stage,
          )
        })
      },

      dispose() {
        mounting.dispose()

        if (session.detached()) {
          textures.clear()
          tints.request(null)
        }
      },
    }
  }

  /** Ignore errors from an outgoing texture or a body that has already been replaced. */
  function handleImageError({ target }: Pick<Event, 'target'>) {
    const href = target instanceof Element ? target.getAttribute('href') : null

    session.change((stage) => {
      const body = visibleBody(stage.presentation, stage.clock)
      const broken = body?.url === href

      if (!body || href === null || (!broken && !allEyes(body.look).includes(href))) {
        return stage
      }

      textures.fail(imageRequest(href), stage.attempt)
      return settle(broken ? { ...stage, presentation: { kind: 'flat' } } : stage)
    })
  }

  /** Load the requested textures again after a failure. */
  function retry() {
    if (!session.detached()) {
      session.change((stage) => settle({ ...stage, attempt: stage.attempt + 1 }))
    }
  }

  return { frame: session.frame, subscribe: session.subscribe, update, bind, handleImageError, retry }
}

export { createPlushPlayer }
export type { PlushBotRef }
