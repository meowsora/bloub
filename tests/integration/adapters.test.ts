// @vitest-environment happy-dom
import { setImmediate } from 'node:timers/promises'
import { createElement, createRef, StrictMode } from 'react'
import type { ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { createComponent, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import { flushSync as flushSvelte, mount, unmount } from 'svelte'
import type { Component as SvelteComponent } from 'svelte'
import { fromStore, writable } from 'svelte/store'
import { createApp, h, nextTick, shallowRef } from 'vue'
import type { Component as VueComponent } from 'vue'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { manualClock } from '../helpers/clock.js'
import { stubImages } from '../helpers/images.js'
import * as warp from '../../packages/plush/src/warp.js'
import { BloubBot, makeBlock, spinLook } from '@meowsora/bloub'
import type { BloubBotRef } from '@meowsora/bloub'
import { PlushBot } from '@meowsora/bloub/plush'
import type { PlushBotRef } from '@meowsora/bloub/plush'
import { BloubBot as ReactFlat } from '@meowsora/bloub-react'
import { PlushBot as ReactPlush } from '@meowsora/bloub-react/plush'
import { BloubBot as SolidFlat } from '@meowsora/bloub-solid'
import { PlushBot as SolidPlush } from '@meowsora/bloub-solid/plush'
import { BloubBot as SvelteFlat } from '@meowsora/bloub-svelte'
import { PlushBot as SveltePlush } from '@meowsora/bloub-svelte/plush'
import { BloubBot as VueFlat } from '@meowsora/bloub-vue'
import { PlushBot as VuePlush } from '@meowsora/bloub-vue/plush'

type Props = Record<string, unknown>

interface Mounted<Ref> {
  /** Null once the framework has released its ref. */
  bot(): Ref | null
  update(changes: Props): Promise<void>
  dispose(): void | Promise<void>
}

type Mount = <Ref>(style: 'flat' | 'plush', target: HTMLElement, props: Props) => Mounted<Ref>

// Solid and Svelte track each prop through its own getter.
function track(keys: string[], read: () => Props): Props {
  return Object.defineProperties(
    {},
    Object.fromEntries(keys.map((key) => [key, { enumerable: true, get: () => read()[key] }])),
  )
}

const keys = [
  'frozenAt',
  'playing',
  'paused',
  'cycle',
  'gaze',
  'follow',
  'onBlockChange',
  'layer',
  'character',
  'transition',
  'onTextureStatus',
]

const adapters: Record<string, Mount> = {
  vanilla(style, target, props) {
    const bot = new (style === 'flat' ? BloubBot : (PlushBot as unknown as typeof BloubBot))({
      target,
      ...props,
    })
    return {
      bot: () => bot as never,
      update: async (changes) => bot.update(changes),
      dispose: bot.destroy,
    }
  },

  react(style, target, initial) {
    const component = (style === 'flat' ? ReactFlat : ReactPlush) as ComponentType<Props>
    const ref = createRef<never>()
    const root = createRoot(target)
    let props = initial

    function draw() {
      flushSync(() =>
        root.render(createElement(StrictMode, null, createElement(component, { ...props, ref }))),
      )
    }

    draw()
    return {
      bot: () => ref.current,
      async update(changes) {
        props = { ...props, ...changes }
        draw()
      },
      dispose: () => root.unmount(),
    }
  },

  vue(style, target, initial) {
    const component = (style === 'flat' ? VueFlat : VuePlush) as VueComponent
    const ref = shallowRef()
    const props = shallowRef(initial)
    // Vue passes custom artwork as a slot.
    const app = createApp(() =>
      h(component, { ...props.value, ref }, { layer: props.value.layer as never }),
    )
    app.mount(target)
    return {
      bot: () => ref.value,
      async update(changes) {
        props.value = { ...props.value, ...changes }
        await nextTick()
      },
      dispose: () => app.unmount(),
    }
  },

  solid(style, target, initial) {
    const component = (style === 'flat' ? SolidFlat : SolidPlush) as (props: Props) => never
    let bot: never | null = null
    const [props, setProps] = createSignal(initial)
    const dispose = render(
      () =>
        createComponent(
          component,
          Object.assign(track(keys, props), {
            ref(value: never) {
              bot = value
            },
          }),
        ),
      target,
    )
    flush()
    return {
      bot: () => bot,
      async update(changes) {
        setProps((before) => ({ ...before, ...changes }))
        flush()
      },
      dispose() {
        dispose()
        flush()
      },
    }
  },

  svelte(style, target, initial) {
    const component = (style === 'flat' ? SvelteFlat : SveltePlush) as SvelteComponent<Props>
    const props = fromStore(writable(initial))
    const bot = mount(component, { target, props: track(keys, () => props.current) })
    flushSvelte()
    return {
      bot: () => bot as never,
      async update(changes) {
        props.current = { ...props.current, ...changes }
        flushSvelte()
      },
      dispose: () => unmount(bot),
    }
  },
}

const cycle = ['idle', 'thinking', 'wink'].map((state) => makeBlock(state as 'idle'))

afterEach(() => {
  vi.restoreAllMocks()
})

describe.each(Object.entries(adapters))('%s', (_, attach) => {
  function mountAvatar<Ref>(style: 'flat' | 'plush', props: Props) {
    const target = document.createElement('div')
    const clock = manualClock()
    const avatar = attach<Ref>(style, target, props)
    onTestFinished(avatar.dispose)
    return { ...avatar, target, clock }
  }

  it('controls playback until the avatar is removed', async () => {
    const report = vi.fn()
    const gaze = vi.fn(spinLook)
    const { bot, update, dispose, target, clock } = mountAvatar<BloubBotRef>('flat', {
      cycle,
      frozenAt: 1,
      gaze,
      onBlockChange: report,
    })
    const { svg, seek, position } = bot()!
    expect(svg).toBe(target.querySelector('svg'))
    expect(report).not.toHaveBeenCalled()
    expect(target.querySelectorAll('mask path[transform]')).toHaveLength(2)

    // A still frame stays in place while the resume position changes.
    seek(1, 0.5)
    expect(report).toHaveBeenCalledExactlyOnceWith({ index: 1, offset: 0.5, state: 'thinking' })
    expect(target.querySelectorAll('mask path[transform]')).toHaveLength(2)
    expect(clock.running).toBe(false)

    await update({ frozenAt: undefined, playing: true })
    await setImmediate()
    expect(target.querySelectorAll('mask path[transform]')).toHaveLength(0)
    expect(target.querySelectorAll('circle')).toHaveLength(2)
    clock.tick(2)
    expect(position()?.offset).toBeCloseTo(0.52)

    await dispose()
    expect(target.querySelector('svg')).toBeNull()
    expect(clock.running).toBe(false)
    report.mockClear()
    gaze.mockClear()
    seek(0, 0.1)
    expect(report).not.toHaveBeenCalled()
    expect(gaze).not.toHaveBeenCalled()
  })

  it('releases everything when the first custom layer removes the avatar', async () => {
    const detach = vi.spyOn(window, 'removeEventListener')
    const report = vi.fn()
    let remove: (() => void) | undefined
    const layer = vi.fn(() => {
      // React finishes its render before it can unmount the root.
      queueMicrotask(() => remove?.())
      return null
    })
    const { target, clock, dispose } = mountAvatar('flat', {
      cycle,
      playing: true,
      follow: true,
      layer,
      onBlockChange: report,
    })
    remove = () => void dispose()
    await setImmediate()
    expect(layer).toHaveBeenCalled()
    expect(target.querySelector('svg')).toBeNull()
    expect(detach).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(clock.running).toBe(false)
    expect(report).not.toHaveBeenCalled()
  })

  it('shows the canvas of a warp, releases it afterwards and can retry textures', async () => {
    let fail = false
    stubImages(async (url) => {
      if (fail && url.includes('cloe')) {
        throw new Error('offline')
      }
    })
    const gl = { draw: vi.fn(), dispose: vi.fn() }
    const create = vi.spyOn(warp, 'createWarp').mockReturnValue(gl)
    const status = vi.fn()
    const { target, clock, bot, update, dispose } = mountAvatar<PlushBotRef>('plush', {
      character: 'nexo',
      paused: true,
      transition: 'warp',
      onTextureStatus: status,
    })
    const body = () => target.querySelector('image')?.getAttribute('href')

    async function settle() {
      await setImmediate()
      for (let i = 0; i < 80 && clock.running; i++) {
        clock.tick()
        await nextTick()
      }
    }

    await settle()
    expect(bot()!.svg).toBe(target.querySelector('svg'))
    expect(body()).toContain('nexo-body')
    await update({ character: 'vita' })
    await setImmediate()
    const canvas = target.querySelector('foreignObject canvas')
    expect(canvas).toBeInstanceOf(HTMLCanvasElement)
    clock.tick(4)
    await setImmediate()
    expect(target.querySelector('foreignObject canvas')).toBe(canvas)

    await settle()
    expect(target.querySelector('canvas')).toBeNull()
    expect(body()).toContain('vita-body')
    expect(create).toHaveBeenCalledOnce()
    expect(gl.draw.mock.calls.length).toBeGreaterThan(5)
    expect(gl.dispose).toHaveBeenCalledOnce()

    fail = true
    await update({ character: 'cloe' })
    await settle()
    expect(status).toHaveBeenLastCalledWith('error')
    expect(body()).toContain('vita-body')
    fail = false
    bot()!.retry()
    await setImmediate()
    expect(status).toHaveBeenLastCalledWith('ready')
    await dispose()
    expect(gl.dispose).toHaveBeenCalledTimes(2)
    expect(clock.running).toBe(false)
  })
})
