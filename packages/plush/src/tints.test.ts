import { setImmediate } from 'node:timers/promises'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as tint from './tintImage.js'
import { createTints } from './tints.js'

const finish = new Map<string, (url: string | null) => void>()
const tinted = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  finish.clear()
  tinted.mockReset()
  vi.spyOn(tint, 'tinted').mockImplementation((source, ink) => {
    tinted(source, ink)
    return new Promise((resolve, reject) => {
      finish.set(ink, (url) => (url ? resolve(url) : reject(new Error('encoding failed'))))
    })
  })
})

afterEach(() => {
  expect(vi.getTimerCount()).toBe(0)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function choice(ink: string, source = 'ghost', attempt = 0) {
  return { source, ink, attempt }
}

function setup(...inks: string[]) {
  const changed = vi.fn()
  const tints = createTints(changed)
  inks.forEach((ink) => tints.request(choice(ink)))
  return { ...tints, changed }
}

it('finishes the tint in progress as a preview and then only the latest color', async () => {
  const { read, preview, changed } = setup('red', 'blue', 'purple')
  expect(tinted.mock.calls).toEqual([['ghost', 'red']])
  finish.get('red')!('/red.webp')
  await setImmediate()
  expect(preview()).toEqual({ source: 'ghost', ink: 'red', url: '/red.webp' })
  expect(tinted).toHaveBeenLastCalledWith('ghost', 'purple')
  expect(read(choice('purple')).status).toBe('loading')
  expect(changed).toHaveBeenCalledOnce()

  finish.get('purple')!('/purple.webp')
  await setImmediate()
  expect(read(choice('purple'))).toMatchObject({ status: 'ready', url: '/purple.webp' })
  expect(tinted).toHaveBeenCalledTimes(2)
})

it('continues to the latest color when a preview fails', async () => {
  const { preview } = setup('red', 'blue')
  finish.get('red')!(null)
  await setImmediate()
  expect(preview()).toBeUndefined()
  expect(tinted).toHaveBeenLastCalledWith('ghost', 'blue')
})

it('stops waiting for a slow encoder and ignores its result', async () => {
  const { preview, changed } = setup('red', 'blue', 'purple')
  vi.advanceTimersByTime(100)
  expect(tinted.mock.calls).toEqual([
    ['ghost', 'red'],
    ['ghost', 'purple'],
  ])
  finish.get('red')!('/red.webp')
  await setImmediate()
  expect(preview()).toBeUndefined()
  expect(changed).not.toHaveBeenCalled()
})

it('starts cached colors and other sources immediately', () => {
  const { request } = setup('red', 'blue')
  vi.spyOn(tint, 'hasBodyTint').mockReturnValueOnce(true)
  request(choice('green'))
  expect(tinted).toHaveBeenLastCalledWith('ghost', 'green')
  request(choice('blue'))
  request(choice('blue', 'circle'))
  expect(tinted).toHaveBeenLastCalledWith('circle', 'blue')
  expect(tinted).toHaveBeenCalledTimes(3)
})

it('forgets everything once no tint is needed', async () => {
  const { request, read, changed } = setup('red', 'blue')
  request(null)
  finish.get('red')!('/red.webp')
  await setImmediate()
  expect(read(choice('red')).status).toBe('loading')
  expect(tinted).toHaveBeenCalledOnce()
  expect(changed).not.toHaveBeenCalled()
})

it('tints a failed color again only for a new attempt', async () => {
  const { request, read } = setup('red')
  finish.get('red')!(null)
  await setImmediate()
  request(choice('red'))
  expect(read(choice('red')).status).toBe('error')
  expect(tinted).toHaveBeenCalledOnce()
  expect(read(choice('red', 'ghost', 1)).status).toBe('loading')
  request(choice('red', 'ghost', 1))
  expect(tinted).toHaveBeenCalledTimes(2)
})
