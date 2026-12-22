// @vitest-environment happy-dom
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { BloubBot, createAvatars, createMotion, makeBlock, sampleMotion } from './index.js'
import { PlushBot } from './plush/index.js'
import * as tint from '../../plush/src/tintImage.js'
import { manualClock } from '../../../tests/helpers/clock.js'
import { stubImages } from '../../../tests/helpers/images.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('rejects a missing mount target before scheduling a frame', () => {
  const clock = manualClock()
  const target = document.querySelector('#missing')!

  expect(() => new BloubBot({ target })).toThrow('Bloub requires a target element')
  expect(() => new PlushBot({ target })).toThrow('Bloub requires a target element')
  expect(clock.running).toBe(false)
})

it('rolls back the SVG and its listeners when the first custom layer throws', () => {
  const clock = manualClock()
  const target = document.createElement('div')
  const listen = vi.spyOn(window, 'addEventListener')
  const error = new Error('Initial drawing failed')

  function mount() {
    return new BloubBot({
      target,
      follow: true,
      layer() {
        throw error
      },
    })
  }

  expect(mount).toThrow(error)
  expect(target.children).toHaveLength(0)
  expect(listen).not.toHaveBeenCalledWith('pointermove', expect.any(Function))
  expect(clock.running).toBe(false)
})

it('patches a stable SVG in place and removes only its own nodes and listeners', () => {
  const clock = manualClock()
  const target = document.createElement('div')
  const sibling = document.createElement('span')
  target.appendChild(sibling)
  const detach = vi.spyOn(window, 'removeEventListener')
  const bot = new BloubBot({ target, state: 'thinking', size: 64, color: 'purple', follow: true })
  onTestFinished(bot.destroy)
  const svg = bot.svg
  const path = svg.querySelector('mask path')!
  const initial = path.getAttribute('d')
  const observe = vi.spyOn(svg, 'setAttribute')
  clock.tick(5)

  expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg')
  expect(target.lastChild).toBe(svg)
  expect(svg.querySelector('mask path')).toBe(path)
  expect(path.getAttribute('d')).not.toEqual(initial)
  expect(observe).not.toHaveBeenCalled()

  bot.update({ frozenAt: 0.25, className: 'assistant', style: 'display:block' })
  expect(clock.running).toBe(false)
  expect(path.getAttribute('d')).toBe(sampleMotion(createMotion({ state: 'thinking' }), 0.25).bodyPath)
  bot.update({ ariaLabel: 'New label', className: undefined })
  expect(svg.getAttribute('aria-label')).toBe('New label')
  expect(svg.hasAttribute('class')).toBe(false)
  expect(svg.getAttribute('width')).toBe('64')
  expect(svg.getAttribute('style')).toBe('display:block')
  expect(svg.querySelector('rect')?.getAttribute('fill')).toBe('#8b5cf6')

  bot.update({ frozenAt: undefined })
  expect(clock.running).toBe(true)
  bot.destroy()
  bot.destroy()
  bot.update({ state: 'idle' })
  expect(target.children).toHaveLength(1)
  expect(target.firstChild).toBe(sibling)
  expect(clock.running).toBe(false)
  expect(detach).toHaveBeenCalledWith('pointermove', expect.any(Function))
})

it('keeps a persistent group for a custom layer', () => {
  const target = document.createElement('div')
  const bot = new BloubBot({
    target,
    frozenAt: 0,
    layer(context, group) {
      group.setAttribute('data-time', String(context.time()))
      group.setAttribute('fill', context.ink())
    },
  })
  onTestFinished(bot.destroy)
  const layer = target.querySelector('[data-time]')!
  bot.update({ frozenAt: 0.5 })
  expect(target.querySelector('[data-time]')).toBe(layer)
  expect(layer.getAttribute('data-time')).toBe('0.5')
  expect(target.querySelector('mask')).toBeNull()
  bot.update({ layer: undefined })
  expect(target.querySelector('mask')).toBeTruthy()
})

it('lets the latest update choose between a state and a cycle', () => {
  const bot = new BloubBot({ target: document.createElement('div'), state: 'thinking', frozenAt: 0 })
  onTestFinished(bot.destroy)
  bot.update({ cycle: [makeBlock('wink')] })
  expect(bot.position()?.state).toBe('wink')
  bot.update({ state: 'notify' })
  expect(bot.position()).toBeNull()
  bot.update({ state: undefined })
  expect(bot.position()?.state).toBe('wink')
})

it.each([false, true])('restores a single mask when a layer removes itself (existing: %s)', (existing) => {
  const bot = new BloubBot({ target: document.createElement('div'), frozenAt: 0 })
  onTestFinished(bot.destroy)

  if (existing) {
    bot.update({ layer: vi.fn() })
  }

  bot.update({
    layer() {
      bot.update({ layer: undefined })
    },
  })

  const mask = bot.svg.querySelector('mask')
  expect(mask).toBeTruthy()
  bot.update({ color: 'purple' })
  expect(bot.svg.querySelectorAll('mask')).toHaveLength(1)
  expect(bot.svg.querySelector('mask')).toBe(mask)
  expect(bot.svg.querySelector('rect')?.getAttribute('fill')).toBe('#8b5cf6')
})

it('can restore the original size after a layer resizes the avatar', () => {
  const bot = new BloubBot({ target: document.createElement('div'), size: 64, frozenAt: 0 })
  onTestFinished(bot.destroy)
  bot.update({
    layer: vi.fn().mockImplementationOnce(() => {
      bot.update({ size: 128 })
      expect(bot.svg.getAttribute('width')).toBe('128')
    }),
  })

  expect(bot.svg.getAttribute('width')).toBe('128')
  bot.update({ size: 64 })
  expect(bot.svg.getAttribute('width')).toBe('64')
  expect(bot.svg.getAttribute('height')).toBe('64')
})

it('keeps a frame frozen inside a live playback callback', () => {
  const clock = manualClock()
  const bot = new BloubBot({
    target: document.createElement('div'),
    playing: true,
    cycle: [{ state: 'idle', duration: 0.02 }, makeBlock('thinking')],
    onBlockChange() {
      bot.update({ cycle: undefined, state: 'thinking', frozenAt: 1 })
    },
  })
  onTestFinished(bot.destroy)

  clock.tick(2)
  const path = bot.svg.querySelector('mask path')!
  expect(path.getAttribute('d')).toBe(sampleMotion(createMotion({ state: 'thinking' }), 1).bodyPath)
  expect(clock.running).toBe(false)
})

it('initializes marked descendants once with separate masks and allows remounting', () => {
  manualClock()
  const root = document.createElement('div')
  root.innerHTML =
    '<div data-bloub="ghost" data-size="41" data-color="purple" data-follow></div><div data-bloub="cloud"></div>'
  const avatars = createAvatars(root)
  expect(avatars).toHaveLength(2)
  expect(createAvatars(root)).toEqual([])
  const [first, second] = avatars
  expect(first!.svg.getAttribute('width')).toBe('41')
  expect(first!.svg.querySelector('rect')?.getAttribute('fill')).toBe('#8b5cf6')
  expect(first!.svg.querySelector('mask')!.id).not.toBe(second!.svg.querySelector('mask')!.id)
  first!.destroy()
  const more = createAvatars(root)
  expect(more).toHaveLength(1)
  more[0]!.destroy()
  second!.destroy()
  expect(root.querySelector('svg')).toBeNull()
})

it('ignores stale tints and removes an image error handler on destroy', async () => {
  stubImages()
  const target = document.createElement('div')
  let finish!: (value: string) => void
  const pending = new Promise<string>((resolve) => {
    finish = resolve
  })
  vi.spyOn(tint, 'tinted').mockReturnValueOnce(pending).mockResolvedValue('/next.webp')
  const bot = new PlushBot({ target, shape: 'ghost', color: 'purple', frozenAt: 0 })
  onTestFinished(bot.destroy)
  bot.update({ color: 'red' })
  await vi.waitFor(() => expect(target.querySelector('image')?.getAttribute('href')).toBe('/next.webp'))
  finish('/stale.webp')
  await pending
  expect(target.querySelector('image')?.getAttribute('href')).toBe('/next.webp')
  const group = target.querySelector('image')!.parentElement!
  const remove = vi.spyOn(group, 'removeEventListener')
  bot.destroy()
  expect(remove).toHaveBeenCalledWith('error', expect.any(Function), true)
  expect(target.childElementCount).toBe(0)
})

it('preserves hosted images across ticks and falls back on load failure', async () => {
  stubImages()
  const clock = manualClock()
  const target = document.createElement('div')
  const bot = new PlushBot({ target, character: 'nexo', assetBase: '/avatars/' })
  onTestFinished(bot.destroy)
  await vi.waitFor(() => expect(bot.svg.querySelector('image')).toBeTruthy())
  const image = bot.svg.querySelector('image')!
  const changes = vi.spyOn(image, 'setAttribute')
  clock.tick(8)
  expect(bot.svg.querySelector('image')).toBe(image)
  expect(changes).not.toHaveBeenCalled()
  image.dispatchEvent(new Event('error'))
  expect(bot.svg.querySelector('mask path')).toBeTruthy()
  expect(bot.svg.querySelector('image')).toBeNull()
})
