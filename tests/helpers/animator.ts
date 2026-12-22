import {
  createMotion,
  enterState,
  isSettled,
  restartState,
  sampleMotion,
  setExpression,
  setLook,
  setShape,
} from '../../packages/core/src/index.js'
import type { BotExpression, Look, Motion, StateId } from '../../packages/core/src/index.js'

/** Apply changes to a motion one after another, the way a player does. */
class Animator {
  motion: Motion

  constructor(
    state: StateId = 'idle',
    shape: readonly number[] | null = null,
    expression: BotExpression | null = null,
  ) {
    this.motion = createMotion({ state, shape, expression })
  }

  get state() {
    return this.motion.run.state
  }

  setState(state: StateId, now: number) {
    this.motion = enterState(this.motion, state, now)
  }

  reset(state: StateId, now: number) {
    this.motion = restartState(this.motion, state, now)
  }

  setShape(radii: readonly number[] | null, now = 0) {
    this.motion = setShape(this.motion, radii, now)
  }

  setExpression(expression: BotExpression | null, now = 0) {
    this.motion = setExpression(this.motion, expression, now)
  }

  setLook(look: Look | null, now: number, duration?: number) {
    this.motion = setLook(this.motion, look, now, duration)
  }

  quiet(now: number) {
    return isSettled(this.motion, now)
  }

  sample(now: number) {
    return sampleMotion(this.motion, now)
  }
}

export { Animator }
