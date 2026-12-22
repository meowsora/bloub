import { clamp } from '../engine/math.js'
import { subscribeFrames } from './scheduler.js'
import { observeWidth } from './subpixel.js'
import type { Sight } from './tracking.js'

/** Browser input an avatar needs in its current state. */
interface Needs {
  /** Animation frames, while the avatar is visible. */
  readonly frames: boolean
  readonly fps: number | undefined
  /** Suspend frames offscreen and in a hidden tab. */
  readonly visibility: boolean
  readonly size: boolean
  /** Remember where the pointer is. */
  readonly pointer: boolean
  /** Measure the avatar before each frame to aim at the pointer. */
  readonly bounds: boolean
}

interface Handlers {
  tick(seconds: number, sight: () => Sight | undefined): void
  /** Receives the width in physical pixels and the shorter side in CSS pixels. */
  resize(pixels: number, size: number): void
}

/** The listeners, observers and frame loop of one mounted SVG. */
interface Binding {
  sync(needs: Needs): void
  dispose(): void
}

type Stop = () => void

const NOTHING: Needs = {
  frames: false,
  fps: undefined,
  visibility: false,
  size: false,
  pointer: false,
  bounds: false,
}

/** Turn frame timestamps into elapsed seconds, starting from zero on the first frame. */
function runFrames(
  fps: number | undefined,
  tick: (seconds: number) => void,
  measure: () => void,
): () => void {
  // Allow time spent waiting for the next capped frame, but clamp long stalls.
  const longest = 0.064 + (fps && fps > 0 ? 1 / fps : 0)
  let last: number | undefined

  return subscribeFrames(
    fps,
    (ms) => {
      // Keep the latest timestamp so the next frame counts only new time.
      const previous = last ?? ms
      last = Math.max(previous, ms)
      tick(Math.min((last - previous) / 1000, longest))
    },
    measure,
  )
}

/** Connect an SVG to the browser. Each sync starts or stops only what changed. */
function createBinding(svg: SVGSVGElement, { tick, resize }: Handlers): Binding {
  let needs = NOTHING
  let onscreen = true
  let pointer: { x: number; y: number } | null = null
  let measured: { sight: Sight | undefined } | undefined
  let stopFrames: Stop | undefined
  let stopWatching: Stop | undefined
  let stopSizing: Stop | undefined
  let stopPointer: Stop | undefined

  function measure() {
    measured = needs.bounds ? { sight: locate() } : undefined
  }

  function locate(): Sight | undefined {
    const { left, top, width, height } = svg.getBoundingClientRect()

    if (width === 0 || height === 0) {
      return undefined
    }

    const halfWidth = Math.max(1, window.innerWidth / 2)
    const halfHeight = Math.max(1, window.innerHeight / 2)
    return {
      nx: pointer ? clamp((pointer.x - (left + width / 2)) / halfWidth, -1, 1) : 0,
      ny: pointer ? clamp((pointer.y - (top + height / 2)) / halfHeight, -1, 1) : 0,
      pointer: pointer !== null,
    }
  }

  // A cycle can enter a tracking state after this frame's measurements.
  function sight() {
    measured ??= { sight: locate() }
    return measured.sight
  }

  function startFrames() {
    return runFrames(
      needs.fps,
      (seconds) => {
        tick(seconds, sight)
        measured = undefined
      },
      measure,
    )
  }

  function watch() {
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            onscreen = entries.at(-1)?.isIntersecting ?? onscreen
            syncFrames()
          })

    observer?.observe(svg)
    document.addEventListener('visibilitychange', syncFrames)

    return () => {
      onscreen = true
      observer?.disconnect()
      document.removeEventListener('visibilitychange', syncFrames)
    }
  }

  function measureSize() {
    let active = true
    const observer = observeWidth(svg, (pixels, size) => {
      if (active) {
        resize(pixels, size)
      }
    })

    return () => {
      active = false
      observer?.disconnect()
    }
  }

  function listen() {
    function onMove({ pointerType, clientX, clientY }: PointerEvent) {
      if (pointerType !== 'touch') {
        pointer = { x: clientX, y: clientY }
      }
    }

    function onLeave() {
      pointer = null
    }

    window.addEventListener('pointermove', onMove)
    document.addEventListener('pointerleave', onLeave)

    return () => {
      pointer = null
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }

  function toggle(on: boolean, stop: Stop | undefined, start: () => Stop) {
    if (on) {
      return stop ?? start()
    }

    stop?.()
    return undefined
  }

  function syncFrames() {
    const visible = !needs.visibility || (onscreen && document.visibilityState !== 'hidden')
    const available = typeof requestAnimationFrame !== 'undefined'
    stopFrames = toggle(needs.frames && visible && available, stopFrames, startFrames)
  }

  function sync(next: Needs) {
    const { fps } = needs
    needs = next

    if (fps !== next.fps) {
      stopFrames?.()
      stopFrames = undefined
    }

    stopPointer = toggle(next.pointer, stopPointer, listen)
    stopSizing = toggle(next.size, stopSizing, measureSize)
    stopWatching = toggle(next.visibility, stopWatching, watch)
    syncFrames()
  }

  return { sync, dispose: () => sync(NOTHING) }
}

export { createBinding }
export type { Needs }
