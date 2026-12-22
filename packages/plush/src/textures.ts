import type { TextureStatus } from './appearance.js'
import { loadImage } from './image.js'
import { tinted } from './tintImage.js'
import type { TintPart } from './tint.js'
import { createWarp } from './warp.js'

/** A texture to load. Requests with the same key share one result. */
interface TextureRequest {
  readonly key: string
  load(): unknown
}

/** Everything an avatar needs in its current state. */
interface TextureNeeds {
  readonly requests: readonly TextureRequest[]
  /** Loaded textures to hold on to, although nothing on screen uses them right now. */
  readonly keep: ReadonlySet<string>
  /** Failures from an earlier attempt are loaded again. */
  readonly attempt: number
}

interface Entry {
  status: TextureStatus
  value: unknown
  attempt: number
}

/** A WebGL blend between two bodies. It brings its own canvas, so any renderer can insert it. */
interface WarpCanvas {
  /** Use as the ref of a container element. */
  attach(container: Element | null): void
  draw(blend: number, side: number): void
  dispose(): void
}

function imageRequest(url: string, crossOrigin: 'anonymous' | null = null): TextureRequest {
  return { key: `image ${crossOrigin ?? ''} ${url}`, load: () => loadImage(url, crossOrigin) }
}

function tintRequest(source: string, ink: string, part: TintPart): TextureRequest {
  return { key: `${part} ${ink} ${source}`, load: () => tinted(source, ink, part) }
}

/** Allocate WebGL for one warp. Fail before the transition starts if the browser cannot draw it. */
function openWarp(
  before: HTMLImageElement,
  after: HTMLImageElement,
  from: readonly number[],
  to: readonly number[],
): WarpCanvas {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'width:100%;height:100%;display:block'
  const warp = createWarp(canvas, { before, after }, from, to)

  if (!warp) {
    throw new Error('plush: WebGL 2 is unavailable')
  }

  return {
    attach(container) {
      if (container && canvas.parentNode !== container) {
        container.replaceChildren(canvas)
      }
    },

    draw(blend, side) {
      if (canvas.width !== side) {
        canvas.width = side
        canvas.height = side
      }

      warp.draw(blend)
    },

    dispose: warp.dispose,
  }
}

function release({ value }: Entry) {
  if (value && typeof value === 'object' && 'dispose' in value) {
    ;(value as WarpCanvas).dispose()
  }
}

/**
 * Load what an avatar needs and forget the rest. Reading a texture never starts a load, and a
 * result that arrives after its request was dropped is ignored.
 */
function createTextures(changed: () => void) {
  const entries = new Map<string, Entry>()

  async function start({ key, load }: TextureRequest, attempt: number) {
    const entry: Entry = { status: 'loading', value: undefined, attempt }
    entries.set(key, entry)

    try {
      entry.value = await load()
      entry.status = 'ready'
    } catch {
      entry.status = 'error'
    }

    if (entries.get(key) === entry) {
      changed()
    } else {
      release(entry)
    }
  }

  function sync({ requests, keep, attempt }: TextureNeeds) {
    const wanted = new Map(requests.map((request) => [request.key, request]))

    for (const [key, entry] of entries) {
      const outdated = entry.status === 'error' && entry.attempt !== attempt
      const unused = !wanted.has(key) && (entry.status === 'error' || !keep.has(key))

      if (outdated || unused) {
        entries.delete(key)
        release(entry)
      }
    }

    for (const request of wanted.values()) {
      if (!entries.has(request.key)) {
        void start(request, attempt)
      }
    }
  }

  function status({ key }: TextureRequest, attempt: number): TextureStatus {
    const entry = entries.get(key)
    return !entry || (entry.status === 'error' && entry.attempt !== attempt) ? 'loading' : entry.status
  }

  function read<T>({ key }: TextureRequest): T | undefined {
    return entries.get(key)?.value as T | undefined
  }

  /** Record that a decoded image still failed to paint. */
  function fail({ key }: TextureRequest, attempt: number) {
    entries.set(key, { status: 'error', value: undefined, attempt })
  }

  function clear() {
    for (const entry of entries.values()) {
      release(entry)
    }

    entries.clear()
  }

  return { sync, status, read, fail, clear }
}

type Textures = ReturnType<typeof createTextures>

export { createTextures, imageRequest, openWarp, tintRequest }
export type { TextureNeeds, TextureRequest, Textures, WarpCanvas }
