import type { TextureStatus } from './appearance.js'
import { hasBodyTint, tinted } from './tintImage.js'

/** A body color on a texture source. */
interface TintChoice {
  readonly source: string
  readonly ink: string
  /** Failures from an earlier attempt are tinted again. */
  readonly attempt: number
}

interface Tint extends TintChoice {
  status: TextureStatus
  url?: string
}

// A slow encoder must not indefinitely block a more recent uncached choice.
const MAX_WAIT_MS = 100

function sameTint(a: TintChoice | undefined, b: TintChoice) {
  return a?.source === b.source && a.ink === b.ink
}

/**
 * Tint one body at a time. While a color picker is dragged, the tint in progress finishes as a
 * preview and only the latest choice follows it. Cached colors skip the line.
 */
function createTints(changed: () => void) {
  let active: Tint | undefined
  let next: TintChoice | undefined
  let preview: { source: string; ink: string; url: string } | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined

  function stopWaiting() {
    clearTimeout(deadline)
    deadline = undefined
    next = undefined
  }

  async function start(choice: TintChoice) {
    const tint: Tint = { ...choice, status: 'loading' }
    stopWaiting()
    active = tint

    try {
      tint.url = await tinted(choice.source, choice.ink, 'body')
      tint.status = 'ready'
    } catch {
      tint.status = 'error'
    }

    if (active !== tint) {
      return
    }

    if (next) {
      preview = tint.url === undefined ? preview : { source: tint.source, ink: tint.ink, url: tint.url }
      void start(next)
    }

    changed()
  }

  /** Choose the color to show next, or nothing when the visible body does not need one. */
  function request(choice: TintChoice | null) {
    if (!choice) {
      stopWaiting()
      active = undefined
      preview = undefined
      return
    }

    if (preview?.source !== choice.source) {
      preview = undefined
    }

    if (sameTint(active, choice) && (active!.status !== 'error' || active!.attempt === choice.attempt)) {
      stopWaiting()
    } else if (
      active?.status === 'loading' &&
      active.source === choice.source &&
      !hasBodyTint(choice.source, choice.ink)
    ) {
      next = choice
      deadline ??= setTimeout(() => void start(next!), MAX_WAIT_MS)
    } else {
      void start(choice)
    }
  }

  function read(choice: TintChoice): { status: TextureStatus; url?: string } {
    const current = sameTint(active, choice) ? active! : undefined
    return !current || (current.status === 'error' && current.attempt !== choice.attempt)
      ? { status: 'loading' }
      : current
  }

  return { request, read, preview: () => preview }
}

type Tints = ReturnType<typeof createTints>

export { createTints }
export type { TintChoice, Tints }
