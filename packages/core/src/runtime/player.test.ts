// @vitest-environment happy-dom
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { SHAPES, STATES, defaultCycle, makeBlock, spinLook } from '../index.js'
import type { Look, StateId } from '../index.js'
import { createRng } from '../engine/math.js'
import { EXPRESSION_BY_ID, SHAPE_BY_ID, SHAPE_MORPH } from '../internal.js'
import { createPlayer } from './player.js'
import type { AvatarOptions, BlockPosition } from './types.js'
import { Animator } from '../../../../tests/helpers/animator.js'
import { manualClock } from '../../../../tests/helpers/clock.js'

const { blocks: loop } = defaultCycle()

function advanceSecond(timer: ReturnType<typeof manualClock>, start = 0) {
  for (let frame = 1; frame <= 60; frame++) {
    vi.advanceTimersByTime(1000 / 60)
    timer.advance(start + Math.round((frame * 10000) / 60) / 10)
  }
}

function attach(playback: ReturnType<typeof createPlayer>, box = new DOMRect(0, 0, 100, 100)) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const measure = vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(box)
  const { start, dispose } = playback.bind(svg)
  onTestFinished(dispose)
  start()
  return { dispose, measure }
}

function player(initial: AvatarOptions, timer = manualClock()) {
  const playback = createPlayer(initial)
  const { dispose } = attach(playback)

  return {
    ...playback,
    timer,
    unmount: dispose,
    advance: timer.tick,
    pose: () => playback.frame().pose,
  }
}

function still(options: AvatarOptions) {
  return createPlayer(options).frame().pose
}

function movePointer(x: number, y = 50) {
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse' }))
}

function bodyWidth(path: string) {
  const xs = path.match(/-?\d+(\.\d+)?/g)!.filter((_, i) => i % 2 === 0)
  return Math.max(...xs.map(Number)) - Math.min(...xs.map(Number))
}

describe('frame scheduling', () => {
  it.each([60, 30, 24, 15])('draws %i fps with rounded 60 Hz timestamps', (fps) => {
    const { timer, subscribe } = player({ fps })
    const draw = vi.fn()
    timer.advance(0)
    subscribe(draw)
    advanceSecond(timer)
    expect(draw).toHaveBeenCalledTimes(fps)
  })

  it('switches active frame caps without retaining the previous cadence', () => {
    const { timer, update, subscribe } = player({ fps: 60 })
    const draw = vi.fn()
    subscribe(draw)

    for (const [second, fps] of [60, 30, 15, 0].entries()) {
      const start = second * 1000
      update({ fps })
      timer.advance(start)
      draw.mockClear()

      advanceSecond(timer, start)
      expect(draw).toHaveBeenCalledTimes(fps || 60)
    }
  })

  it('sleeps between low-rate frames until the cap is removed', () => {
    const { timer, update } = player({ fps: 30 })
    timer.advance(16)
    expect(timer.running).toBe(false)
    vi.advanceTimersByTime(30)
    expect(timer.running).toBe(true)

    update({})
    timer.advance(48)
    expect(timer.running).toBe(true)
  })

  it('shares a single frame request between avatars with the same rate', () => {
    const timer = manualClock()
    const first = player({ fps: 30 }, timer)
    timer.advance(16)
    const second = player({ fps: 30 }, timer)
    expect(timer.request).toHaveBeenCalledOnce()
    timer.request.mockClear()

    for (let time = 50; time <= 186; time += 34) {
      vi.advanceTimersByTime(34)
      timer.advance(time)
      expect(second.frame().clock).toBeCloseTo((time - 50) / 1000)
      expect(first.frame().clock).toBeCloseTo((time - 16) / 1000)
    }

    expect(timer.request).toHaveBeenCalledTimes(5)
    first.unmount()
    second.unmount()
    expect(timer.running).toBe(false)
  })

  it('keeps animation time accurate across slow frames', () => {
    const { timer, frame } = player({ fps: 5 })

    for (let ms = 0; ms <= 2000; ms += 200) {
      vi.advanceTimersByTime(200)
      timer.advance(ms)
    }

    expect(frame().clock).toBeCloseTo(2)
  })

  it('avoids rewinding or double-counting time after a backward timestamp', () => {
    const p = player({ playing: true, cycle: [{ state: 'idle', duration: 0.02 }, makeBlock('thinking')] })
    p.timer.advance(80)
    p.timer.advance(100)
    expect(p.frame().clock).toBe(0.02)

    // A 0.2 ms step back falls within the scheduler's tolerance just as the new block starts.
    p.timer.advance(99.8)
    expect(p.position()).toEqual({ index: 1, offset: 0, state: 'thinking' })
    p.timer.advance(120)
    expect(p.position()?.offset).toBe(0.02)
    expect(p.frame().clock).toBe(0.04)
  })

  it('suspends offscreen avatars and resumes them on entry', () => {
    const timer = manualClock()
    let report: ((entries: { isIntersecting: boolean }[]) => void) | undefined
    const disconnect = vi.fn()

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect = disconnect

        observe = vi.fn()

        constructor(callback: typeof report) {
          report = callback
        }
      },
    )

    const p = player({}, timer)
    expect(timer.running).toBe(true)
    report!([{ isIntersecting: false }])
    expect(timer.running).toBe(false)
    report!([{ isIntersecting: true }])
    expect(timer.running).toBe(true)

    p.update({ frozenAt: 0 })
    expect(disconnect).toHaveBeenCalledOnce()
    expect(timer.running).toBe(false)
  })

  it('finishes transitions before pausing and ignores wall time spent paused', () => {
    const p = player({})
    p.advance(30)
    p.update({ paused: true })
    p.advance(250)
    expect(p.timer.running).toBe(false)
    const settled = p.pose()

    p.update({})
    p.advance(1, 5000)
    expect(p.pose()).toEqual(settled)
    p.advance(10)
    expect(p.pose()).not.toEqual(settled)

    p.update({ paused: true })
    p.advance(250)
    p.update({ paused: true, expression: 'surprised' })
    p.advance(Math.floor(SHAPE_MORPH / 0.02))
    expect(p.timer.running).toBe(true)
    p.advance(250)
    expect(p.timer.running).toBe(false)
    expect(p.pose().eyes[0]?.w).toBe(EXPRESSION_BY_ID.get('surprised')!.eyes[0].w * 100)
  })

  it.each([0, -1, 1e-18])('settles when a layer keeps holding for %d seconds', (rest) => {
    const p = player({ paused: true })
    const end = p.frame().clock + 0.9

    p.subscribe(() => {
      const remaining = end - p.frame().clock
      p.hold(remaining > 0 ? remaining : rest)
    })
    p.hold(0.02)
    p.advance(150)
    expect(p.frame().clock).toBeGreaterThanOrEqual(end)
    expect(p.timer.running).toBe(false)

    // React and Vue render the last frame after the player has already settled.
    p.hold(rest)
    expect(p.timer.running).toBe(false)
  })
})

describe('time within a program', () => {
  it('uses the same time for a still frame, a starting offset and live playback', () => {
    const look: Look = { yaw: -26, pitch: 10, mix: 1, spin: 0, wander: 0 }
    const cycle = [
      { state: 'idle', duration: 0.02 },
      { state: 'wink', duration: 0.02 },
      { state: 'wide', duration: 1 },
    ] as const
    const props = { cycle, playing: true, shape: 'droplet', gaze: () => look } as const
    const p = player(props)
    p.advance(4)
    expect(p.frame().time).toBeCloseTo(0.06)
    expect(p.pose().eyes[0]?.x).toBeCloseTo(-26.79, 2)
    expect(p.pose().eyes).toEqual(still({ ...props, frozenAt: p.frame().time }).eyes)
    expect(p.pose().eyes).toEqual(still({ ...props, initialPhase: p.frame().time }).eyes)
  })

  it('measures a still frame from the start of the cycle and wraps it', () => {
    const total = loop.reduce((sum, { duration }) => sum + duration, 0)
    const inside = still({ cycle: loop, frozenAt: 5.02 })
    expect(inside.dots).toHaveLength(2)
    expect(still({ cycle: loop, frozenAt: 5.02 - total }).dots).toHaveLength(2)
    expect(still({ cycle: loop, initialPhase: 5.02 })).toEqual(inside)
  })

  it('starts a standalone animation at its own phase', () => {
    expect(still({ state: 'orbit', initialPhase: 2.5 })).toEqual(new Animator('orbit').sample(2.5))
    expect(still({ state: 'orbit', initialPhase: 9, frozenAt: 2.5 })).toEqual(
      new Animator('orbit').sample(2.5),
    )
  })

  it('keeps intermediate transitions on a tick spanning several blocks', () => {
    const cycle = (['idle', 'thinking'] as const).map((state) => ({ state, duration: 0.04 }))
    const moved = vi.fn()
    const p = player({ cycle, playing: true, fps: 5, onBlockChange: moved })
    p.timer.advance(0)
    vi.advanceTimersByTime(200)
    p.timer.advance(200)

    const reference = new Animator()
    for (let i = 1; i <= 5; i++) {
      reference.setState(cycle[i % 2]!.state, i * 0.04)
    }

    expect(p.pose().dots).toEqual(reference.sample(0.2).dots)
    expect(moved).toHaveBeenCalledExactlyOnceWith({ index: 1, offset: 0, state: 'thinking' })
  })

  it('restarts a repeated state', () => {
    const p = player({ cycle: [makeBlock('swirl')], playing: true })
    p.advance(25)
    expect(p.pose().arcs).toHaveLength(3)
    p.advance(65)
    expect(p.pose().arcs).toHaveLength(3)
  })

  it('skips blocks without a duration and bounds the work for tiny ones', () => {
    const p = player({
      playing: true,
      cycle: [
        { state: 'idle', duration: 0.02 },
        { state: 'wink', duration: 0 },
        { state: 'wide', duration: 1 },
      ],
    })
    p.advance(2)
    expect(p.position()).toEqual({ index: 2, offset: 0, state: 'wide' })

    p.update({ playing: true, cycle: [{ state: 'thinking', duration: 1e-7 }, makeBlock('idle')] })
    p.update({ playing: true, cycle: [{ state: 'thinking', duration: 1e-7 }] })
    p.advance(3)
    expect(p.position()?.state).toBe('thinking')

    p.update({ playing: true, cycle: [{ state: 'wink', duration: 0 }] })
    p.advance(3)
    expect(p.position()).toEqual({ index: 0, offset: 0, state: 'wink' })
  })
})

describe('stopping and resuming a cycle', () => {
  it('moves on from a block that finished while stopped, without a jump', () => {
    const cycle = [{ state: 'comet', duration: 2.4 }, makeBlock('hexagon')] as const
    const p = player({ cycle, playing: true })
    p.advance(46)
    p.update({ cycle })
    p.advance(110)
    expect(p.position()).toEqual({ index: 0, offset: 2.4, state: 'comet' })
    let width = bodyWidth(p.pose().bodyPath)
    let largest = 0

    p.subscribe(() => {
      const next = bodyWidth(p.pose().bodyPath)
      largest = Math.max(largest, Math.abs(next - width))
      width = next
    })
    p.update({ cycle, playing: true })
    expect(p.position()).toEqual({ index: 1, offset: 0, state: 'hexagon' })
    p.advance(40)
    expect(largest).toBeGreaterThan(0)
    expect(largest).toBeLessThan(6)
  })

  it.each([{ playing: false }, { playing: true, paused: true }])(
    'keeps the pose and the block in step across %o',
    (stopped) => {
      const moved = vi.fn()
      const props = { cycle: [makeBlock('burst'), makeBlock('idle')], onBlockChange: moved }
      const p = player({ ...props, playing: true })
      p.advance(3)
      p.update({ ...props, ...stopped })
      p.advance(20)
      p.update({ ...props, playing: true })
      expect(p.position()?.offset).toBe(p.frame().clock)
      expect(p.pose()).toEqual(new Animator('burst').sample(p.frame().clock))
      expect(moved).not.toHaveBeenCalled()
    },
  )

  it('stays in the last paused block instead of crossing its end', () => {
    const moved = vi.fn()
    const cycle = (['wide', 'notify'] as const).map((state) => ({ state, duration: 0.15 }))
    const props = { playing: true, cycle, onBlockChange: moved }
    const p = player(props)
    p.advance(6)
    p.update({ ...props, paused: true })
    p.advance(100)
    expect(p.timer.running).toBe(false)
    expect(moved).not.toHaveBeenCalled()

    p.update(props)
    expect(moved).toHaveBeenCalledExactlyOnceWith({ index: 1, offset: 0, state: 'notify' })
  })
})

describe('seeking', () => {
  it('reports one complete position and ignores invalid targets', () => {
    const moved = vi.fn()
    const p = player({ cycle: loop, onBlockChange: moved })
    expect(moved).not.toHaveBeenCalled()

    p.seek(1, 0.25)
    expect(moved).toHaveBeenCalledExactlyOnceWith({ index: 1, offset: 0.25, state: 'thinking' })
    expect(p.position()).toEqual({ index: 1, offset: 0.25, state: 'thinking' })
    p.seek(-1)
    p.seek(100)
    p.seek(1, NaN)
    expect(moved).toHaveBeenCalledOnce()
  })

  it('has no position to report or change while a single state plays', () => {
    const moved = vi.fn()
    const p = player({ state: 'wink', onBlockChange: moved })
    p.seek(0)
    expect(p.position()).toBeNull()
    expect(moved).not.toHaveBeenCalled()
  })

  it('changes where playback resumes without redrawing a still frame', () => {
    const p = player({ cycle: loop, playing: true, frozenAt: 1 })
    const draw = vi.fn()
    const before = p.frame()
    p.subscribe(draw)
    p.seek(1, 0.5)
    expect(p.frame()).toBe(before)
    expect(draw).not.toHaveBeenCalled()

    p.update({ cycle: loop, playing: true })
    expect(p.pose().dots).toHaveLength(2)
    expect(p.position()).toEqual({ index: 1, offset: 0.5, state: 'thinking' })
    expect(draw).toHaveBeenCalledOnce()
  })

  it('stops responding after unmounting', () => {
    const moved = vi.fn()
    const p = player({ cycle: loop, onBlockChange: moved })
    p.unmount()
    p.seek(1)
    expect(p.position()?.index).toBe(0)
    expect(moved).not.toHaveBeenCalled()
  })
})

describe('editing a program', () => {
  it('draws the same still frame no matter how the avatar got there', () => {
    const random = createRng(7)

    function pick<T>(items: readonly T[]) {
      return items[Math.floor(random() * items.length)]!
    }

    function props(): AvatarOptions {
      return {
        ...(random() < 0.5 && { state: pick(STATES).id }),
        ...(random() < 0.6 && { cycle: pick([loop, loop.slice(3), []]) }),
        ...(random() < 0.4 && { shape: pick(SHAPES).id }),
        ...(random() < 0.4 && { expression: pick(['happy', 'sad'] as const) }),
        ...(random() < 0.4 && { frozenAt: random() * 9 }),
        playing: random() < 0.5,
        paused: random() < 0.3,
      }
    }

    const p = player({})

    for (let i = 0; i < 300; i++) {
      p.update(props())
      p.advance(Math.floor(random() * 12))
      p.seek(Math.floor(random() * 4), random())
      const last = { ...props(), frozenAt: random() * 9 }
      p.update(last)
      expect(p.pose(), JSON.stringify(last)).toEqual(still(last))
    }
  })

  it('gives an explicit state priority over the cycle', () => {
    const p = player({ cycle: loop, state: 'notify', playing: true })
    p.advance(140)
    expect(p.pose().notif).not.toBeNull()
    expect(p.position()).toBeNull()

    p.update({ cycle: loop, playing: true })
    expect(p.position()).toEqual({ index: 0, offset: 0, state: 'idle' })
  })

  it('keeps its place when the contents are equal or only later blocks change', () => {
    const moved = vi.fn()
    const props = { playing: true, onBlockChange: moved }
    const p = player({ ...props, cycle: [makeBlock('idle'), makeBlock('wink')] })
    p.advance(4)
    p.update({ ...props, cycle: [makeBlock('idle'), makeBlock('wink')] })
    p.update({ ...props, cycle: [makeBlock('idle'), makeBlock('thinking'), makeBlock('egg')] })
    p.advance(1)
    expect(p.position()?.offset).toBeCloseTo(0.08)
    expect(moved).not.toHaveBeenCalled()
  })

  it('notices blocks and faces edited in place', () => {
    const cycle = [makeBlock('idle'), makeBlock('wink')]
    const expression = structuredClone(EXPRESSION_BY_ID.get('happy')!)
    const p = player({ cycle, expression, frozenAt: 0 })
    cycle[0]!.state = 'swirl'
    expression.gaze.yaw = -35
    p.update({ cycle, expression, frozenAt: 0 })
    expect(p.position()?.state).toBe('swirl')
    expect(p.pose()).toEqual(still({ cycle, expression: structuredClone(expression), frozenAt: 0 }))
  })

  it.each([
    { name: 'a new current state', cycle: ['wide', 'wink'], expected: { index: 0, state: 'wide' } },
    { name: 'a removed current block', cycle: ['egg'], expected: { index: 0, state: 'egg' }, at: 1 },
  ] as const)('restarts the block for $name', ({ cycle, expected, ...options }) => {
    const moved = vi.fn()
    const start = [makeBlock('idle'), makeBlock('thinking')]
    const p = player({ cycle: start, onBlockChange: moved })
    p.seek('at' in options ? options.at : 0, 0.3)
    moved.mockClear()
    p.update({ cycle: cycle.map(makeBlock), onBlockChange: moved })
    expect(moved).toHaveBeenCalledExactlyOnceWith({ ...expected, offset: 0 })
  })

  it('carries excess time into the next block when the current one gets shorter', () => {
    const p = player({ cycle: [makeBlock('idle'), makeBlock('wide')], playing: true })
    p.advance(33)
    p.update({ cycle: [{ state: 'idle', duration: 0.2 }, makeBlock('wide')], playing: true })
    p.advance(1)
    expect(p.position()?.state).toBe('wide')
    expect(p.position()?.offset).toBeCloseTo(0.46)
  })

  it('falls back to idle for an empty cycle and starts over when blocks return', () => {
    const props = { playing: true }
    const p = player({ ...props, cycle: [makeBlock('thinking')] })
    p.advance(10)
    p.update({ ...props, cycle: [] })
    p.advance(60)
    expect(p.position()).toBeNull()
    expect(p.pose().eyes).toHaveLength(2)
    p.update({ ...props, cycle: [makeBlock('thinking')] })
    expect(p.position()).toEqual({ index: 0, offset: 0, state: 'thinking' })
  })
})

describe('freezing', () => {
  it('returns to the live pose after a preview', () => {
    const props = { paused: true, state: 'thinking' as const }
    const p = player(props)
    p.advance(80)
    const settled = p.pose()
    p.update({ ...props, frozenAt: 5 })
    expect(p.pose()).toEqual(new Animator('thinking').sample(5))
    expect(p.timer.running).toBe(false)
    p.update(props)
    expect(p.pose()).toEqual(settled)
  })

  it('applies changes made while frozen without animating them later', () => {
    const p = player({ frozenAt: 0 })
    const props = { state: 'wink', shape: 'triangle', expression: 'happy' } as const
    p.update({ ...props, frozenAt: 1 })
    const reference = new Animator(
      'wink',
      SHAPE_BY_ID.get('triangle')!.radii,
      EXPRESSION_BY_ID.get('happy')!,
    )
    expect(p.pose()).toEqual(reference.sample(1))
    p.update(props)
    expect(p.pose()).toEqual(reference.sample(0))
  })

  it('leaves the frame alone when nothing visible changes', () => {
    const p = player({ frozenAt: 1 })
    const before = p.frame()
    p.update({ frozenAt: 1, color: 'red', onBlockChange: vi.fn() })
    expect(p.frame()).toBe(before)
  })
})

describe('scripted gaze', () => {
  it('starts with the program and continues from there', () => {
    const props = { cycle: loop, playing: true, initialPhase: 0.5, gaze: spinLook }
    const p = player(props)
    expect(p.pose()).toEqual(still({ ...props, frozenAt: 0.5 }))
    p.advance(2)
    expect(p.pose().eyes).toEqual(still({ ...props, frozenAt: 0.52 }).eyes)
  })

  it('keeps the script running when an inline function is replaced on every render', () => {
    let time = 0
    const gaze = () => (t: number) => {
      time = t
      return spinLook(t)
    }
    const p = player({ gaze: gaze() })

    for (let i = 0; i < 100; i++) {
      p.update({ gaze: gaze() })
      p.advance(1)
    }

    expect(time).toBeCloseTo(1.98)
    p.update({ gaze: gaze(), gazeKey: 'again' })
    expect(time).toBe(0)
  })

  it('returns to the natural gaze when the script is removed or returns nonsense', () => {
    const timer = manualClock()
    const look: Look = { yaw: 40, pitch: 0, mix: 1, spin: 0, wander: 0 }
    const p = player({ gaze: () => look }, timer)
    const broken = player({ gaze: () => ({ ...look, yaw: NaN }) }, timer)
    const reference = player({}, timer)
    p.advance(30)
    expect(broken.pose().eyes).toEqual(reference.pose().eyes)
    expect(p.pose().eyes[0]?.matrix).not.toBe(reference.pose().eyes[0]?.matrix)
    p.update({ gaze: null })
    p.advance(60)
    expect(p.pose().eyes[0]?.matrix).toBe(reference.pose().eyes[0]?.matrix)
  })

  it('shows a new script while paused', () => {
    const p = player({ paused: true })
    p.advance(60)
    expect(p.timer.running).toBe(false)
    const before = p.pose().eyes[0]!.x
    p.update({ paused: true, gaze: () => ({ yaw: -40, pitch: 0, mix: 1, spin: 0, wander: 0 }) })
    expect(p.pose().eyes[0]!.x).toBeLessThan(before - 20)
  })
})

describe('pointer tracking', () => {
  it('measures tracking avatars before drawing any of them and remeasures on each frame', () => {
    const timer = manualClock()
    const groups = new Map<number, string[]>()

    for (const fps of [15, 60]) {
      const events: string[] = []
      groups.set(fps, events)

      for (const name of ['a', 'b']) {
        const playback = createPlayer({ follow: true, fps })
        const { measure } = attach(playback)
        measure.mockImplementation(() => {
          events.push('read ' + name)
          return new DOMRect(10, 10, 100, 100)
        })
        onTestFinished(playback.subscribe(() => events.push('draw ' + name)))
      }
    }

    timer.advance(0)
    groups.forEach((events) => events.splice(0))
    advanceSecond(timer)
    for (const [fps, events] of groups) {
      expect(events).toEqual(Array(fps).fill(['read a', 'read b', 'draw a', 'draw b']).flat())
    }
  })

  it('turns forward into tracking without first spinning backwards', () => {
    const p = player({ follow: true })
    const start = p.pose().eyes[0]!.x
    p.advance(3, 1000 / 60)
    expect(p.pose().eyes[0]?.x).toBeGreaterThan(start)
    p.advance(64, 1000 / 60)
    expect(p.pose().eyes).toHaveLength(2)
    expect(p.pose().eyes[0]!.x).toBeLessThan(0)
  })

  it('resumes tracking during a release without snapping back to the resting pose', () => {
    const p = player({ follow: true })
    p.advance(70)
    p.update({ follow: false })
    p.advance(1)
    const { x } = p.pose().eyes[0]!
    p.update({ follow: true })
    p.advance(1)
    expect(Math.abs(p.pose().eyes[0]!.x - x)).toBeLessThan(12)
  })

  it('blends from the pointer back to a scripted gaze', () => {
    const gaze = () => ({ yaw: 40, pitch: 0, mix: 1, spin: 0, wander: 0 })
    const p = player({ follow: true, gaze })
    movePointer(-500)
    p.advance(100)
    const before = p.pose().eyes[0]!.x
    expect(before).toBeLessThan(0)
    p.update({ gaze })
    p.advance(1)
    expect(Math.abs(p.pose().eyes[0]!.x - before)).toBeLessThan(12)
    p.advance(60)
    expect(p.pose().eyes[0]!.x).toBeGreaterThan(0)
  })

  it('turns away in states with their own face and keeps tracking while paused', () => {
    const p = player({ follow: true, paused: true })
    movePointer(1200)
    p.advance(150)
    expect(p.timer.running).toBe(true)
    p.update({ follow: true, paused: true, state: 'wink' })
    p.advance(250)
    expect(p.timer.running).toBe(false)
    expect(p.pose().eyes).toEqual(new Animator('wink').sample(p.frame().clock).eyes)
  })

  it.each([{ follow: false }, { follow: true, frozenAt: 0 }])(
    'forgets the last pointer when tracking stops with %o',
    (stopped) => {
      const timer = manualClock()
      const p = player({ follow: true }, timer)
      const reference = player({ follow: true }, timer)
      movePointer(1200)
      p.advance(100)

      p.update(stopped)
      document.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      reference.update(stopped)
      p.advance(80)
      p.update({ follow: true })
      reference.update({ follow: true })
      p.advance(120)
      expect(p.pose().eyes[0]?.matrix).toBe(reference.pose().eyes[0]?.matrix)
    },
  )
})

describe('changes requested by callbacks', () => {
  it('finishes one change before starting the next', () => {
    const events: BlockPosition[] = []
    const seen: StateId[] = []
    const props: AvatarOptions = {
      cycle: loop,
      onBlockChange(position) {
        events.push(position)

        if (position.index === 1) {
          p.seek(2, 0.1)
          // The request waits for the current change to finish.
          expect(p.position()?.index).toBe(1)
          p.update({ ...props, expression: 'happy' })
        }
      },
    }
    const p = player(props)
    p.subscribe(() => seen.push(p.position()!.state))
    p.seek(1)
    expect(events.map(({ index }) => index)).toEqual([1, 2])
    expect(p.position()).toEqual({ index: 2, offset: 0.1, state: 'wink' })
    expect(seen).toEqual(['thinking', 'wink', 'wink'])
  })

  it('drops the remaining work when a callback unmounts the avatar', () => {
    const moved = vi.fn(() => {
      p.seek(2)
      p.unmount()
    })
    const p = player({ cycle: loop, onBlockChange: moved })
    p.seek(1)
    expect(moved).toHaveBeenCalledOnce()
    expect(p.position()?.index).toBe(1)
    expect(p.timer.running).toBe(false)
  })

  it('commits a change even if a listener throws and stops endless loops', () => {
    const p = player({
      cycle: loop,
      onBlockChange({ index }) {
        if (index === 1) {
          throw new Error('listener failed')
        }

        if (index > 1) {
          p.seek(index === 2 ? 3 : 2)
        }
      },
    })
    expect(() => p.seek(1)).toThrow('listener failed')
    expect(p.position()?.index).toBe(1)
    expect(() => p.seek(2)).toThrow('keeps changing the avatar')
    p.seek(0)
    expect(p.position()?.index).toBe(0)
  })

  it('plays the same animation with and without a listener', () => {
    const timer = manualClock()

    for (const listener of [{}, { onBlockChange: vi.fn() }]) {
      const p = player({ ...listener, cycle: loop, frozenAt: 3.4 }, timer)
      p.update({ ...listener, state: 'thinking' })
      p.advance(100)
      expect(p.pose().dots).toHaveLength(2)
    }
  })
})
