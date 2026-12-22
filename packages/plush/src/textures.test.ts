import { setImmediate } from 'node:timers/promises'
import { expect, it, vi } from 'vitest'
import { createTextures } from './textures.js'
import type { TextureRequest } from './textures.js'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((finish, fail) => {
    resolve = finish
    reject = fail
  })
  return { promise, resolve, reject }
}

function setup() {
  const changed = vi.fn()
  const textures = createTextures(changed)

  function sync(requests: TextureRequest[], keep: string[] = [], attempt = 0) {
    textures.sync({ requests, keep: new Set(keep), attempt })
  }

  return { ...textures, changed, sync }
}

it('loads each request once and never as a side effect of reading it', async () => {
  const { sync, status, read, changed } = setup()
  const request = { key: 'body', load: vi.fn(async () => 'image') }
  expect(status(request, 0)).toBe('loading')
  expect(read(request)).toBeUndefined()
  expect(request.load).not.toHaveBeenCalled()

  sync([request, request])
  sync([request])
  await setImmediate()
  expect(request.load).toHaveBeenCalledOnce()
  expect(changed).toHaveBeenCalledOnce()
  expect(status(request, 0)).toBe('ready')
  expect(read(request)).toBe('image')
})

it.each(['resolve', 'reject'] as const)('ignores and releases a dropped request (%s)', async (outcome) => {
  const { sync, status, changed } = setup()
  const pending = deferred<{ dispose(): void }>()
  const request = { key: 'warp', load: () => pending.promise }
  const dispose = vi.fn()
  sync([request])
  sync([])

  if (outcome === 'resolve') {
    pending.resolve({ dispose })
  } else {
    pending.reject(new Error('late'))
  }

  await setImmediate()
  expect(changed).not.toHaveBeenCalled()
  expect(status(request, 0)).toBe('loading')
  expect(dispose).toHaveBeenCalledTimes(outcome === 'resolve' ? 1 : 0)
})

it('keeps reusable textures without starting them and releases the others', async () => {
  const { sync, read, clear } = setup()
  const dispose = vi.fn()
  const eye = { key: 'eye', load: vi.fn(async () => ({ dispose })) }
  const body = { key: 'body', load: vi.fn(async () => ({ dispose })) }
  sync([eye, body], ['eye'])
  await setImmediate()
  sync([], ['eye', 'other'])
  expect(read(eye)).toBeDefined()
  expect(read(body)).toBeUndefined()
  expect(dispose).toHaveBeenCalledOnce()
  clear()
  expect(dispose).toHaveBeenCalledTimes(2)
})

it('loads a failure again for a new attempt or once it is needed again', async () => {
  const { sync, status, fail } = setup()
  const load = vi.fn(async () => {
    throw new Error('missing')
  })
  const request = { key: 'eye', load }
  sync([request])
  await setImmediate()
  sync([request])
  expect(status(request, 0)).toBe('error')
  expect(load).toHaveBeenCalledOnce()

  expect(status(request, 1)).toBe('loading')
  sync([request], [], 1)
  await setImmediate()
  expect(load).toHaveBeenCalledTimes(2)

  // A failure is worth nothing later, even if a loaded texture would have been kept.
  sync([], ['eye'], 1)
  sync([request], [], 1)
  expect(load).toHaveBeenCalledTimes(3)

  fail(request, 1)
  await setImmediate()
  expect(status(request, 1)).toBe('error')
})
