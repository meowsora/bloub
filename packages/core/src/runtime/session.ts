import { createBinding } from './binding.js'
import type { Needs } from './binding.js'
import type { Mounting } from './types.js'
import type { Sight } from './tracking.js'

interface Commit<State, Frame> {
  readonly state: State
  readonly frame: Frame
}

/** How one avatar style reacts to input. Every method but `committed` only computes its result. */
interface Model<State, Frame> {
  tick(state: State, seconds: number, sight: () => Sight | undefined): State
  resize(state: State, pixels: number, size: number): State
  /** Prepare for a mounted SVG or return to the state expected before the next mount. */
  start?(state: State): State
  stop?(state: State): State
  /** Draw the state. Return the previous frame when nothing visible has changed. */
  draw(state: State, before?: Commit<State, Frame>): Frame
  needs(state: State): Needs
  /** Start loads and call app code once the new frame is available. Runs only while mounted. */
  committed?(state: State, before: State): void
}

// App code that answers every change with another one would otherwise never return.
const MAX_ROUNDS = 100

/**
 * Own the state of one avatar. Input is applied one change at a time: compute the next state,
 * replace it together with its frame, then notify. Changes requested by those notifications wait
 * for their turn, so nobody sees a half-applied update.
 */
function createSession<State, Frame>(initial: State, model: Model<State, Frame>) {
  const subscribers = new Set<() => void>()
  const queue: ((state: State) => State)[] = []
  let state = initial
  let frame = model.draw(state)
  let draining = false
  let failure: { error: unknown } | undefined
  // Undefined before the first mount and null after an unmount, when controls stop responding.
  let mounted: ReturnType<typeof createBinding> | null | undefined

  function attempt(run: () => void) {
    try {
      run()
    } catch (error) {
      failure ??= { error }
    }
  }

  function apply(step: (state: State) => State) {
    const before = { state, frame }
    const next = step(state)

    if (next === state) {
      return
    }

    frame = model.draw(next, before)
    state = next
    mounted?.sync(model.needs(state))

    if (frame !== before.frame) {
      for (const notify of Array.from(subscribers)) {
        attempt(notify)
      }
    }

    if (mounted) {
      model.committed?.(state, before.state)
    }
  }

  function change(step: (state: State) => State) {
    queue.push(step)

    if (draining) {
      return
    }

    draining = true

    for (let round = 0; queue.length; round++) {
      if (round === MAX_ROUNDS) {
        queue.length = 0
        failure ??= { error: new Error('Bloub stopped a callback that keeps changing the avatar') }
        break
      }

      const step = queue.shift()!
      attempt(() => apply(step))
    }

    draining = false
    const failed = failure
    failure = undefined

    if (failed) {
      throw failed.error
    }
  }

  /** Attach to a root SVG. Register `dispose` before `start`, which can reach app code. */
  function bind(svg: SVGSVGElement): Mounting {
    const binding = createBinding(svg, {
      tick: (seconds, sight) => change((current) => model.tick(current, seconds, sight)),
      resize: (pixels, size) => change((current) => model.resize(current, pixels, size)),
    })
    let disposed = false

    function start() {
      if (disposed) {
        return
      }

      mounted = binding

      try {
        change((current) => model.start?.(current) ?? current)

        if (mounted === binding) {
          binding.sync(model.needs(state))
        }
      } catch (error) {
        dispose()
        throw error
      }
    }

    function dispose() {
      if (disposed) {
        return
      }

      disposed = true
      binding.dispose()

      // A framework can mount again before it releases the previous root.
      if (!mounted || mounted === binding) {
        mounted = null
        queue.length = 0
        state = model.stop?.(state) ?? state
      }
    }

    return { start, dispose }
  }

  function subscribe(notify: () => void) {
    subscribers.add(notify)

    return () => {
      subscribers.delete(notify)
    }
  }

  return {
    bind,
    change,
    subscribe,
    frame: () => frame,
    state: () => state,
    /** Whether an unmounted avatar should ignore its controls. */
    detached: () => mounted === null,
  }
}

export { createSession }
export type { Model }
