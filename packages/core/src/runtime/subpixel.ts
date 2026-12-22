import type { RenderedEye } from '../engine/sample.js'

// Movement below 1/32 of a physical pixel does not need a fresh eye transform.
const PIXEL_TOLERANCE = 1 / 32

const EXTENT_MARGIN = 1.5

function withinTolerance(before: RenderedEye, after: RenderedEye, tolerance: number): boolean {
  if (
    before.side !== after.side ||
    before.d !== after.d ||
    before.alpha !== after.alpha ||
    before.w !== after.w ||
    before.h !== after.h
  ) {
    return false
  }

  if (before.open !== after.open || before.rest !== after.rest) {
    return false
  }

  const m = before.axes
  const n = after.axes
  const W = (after.w / 2) * EXTENT_MARGIN
  const H = (after.h / 2) * EXTENT_MARGIN
  const dx = Math.abs(n[0] - m[0]) * W + Math.abs(n[2] - m[2]) * H + Math.abs(after.x - before.x)
  const dy = Math.abs(n[1] - m[1]) * W + Math.abs(n[3] - m[3]) * H + Math.abs(after.y - before.y)

  return Math.hypot(dx, dy) <= tolerance
}

function stabilizeEyes(before: RenderedEye[], after: RenderedEye[], tolerance: number): RenderedEye[] {
  if (!(tolerance > 0) || before.length !== after.length) {
    return after
  }

  for (let i = 0; i < after.length; i++) {
    if (!withinTolerance(before[i]!, after[i]!, tolerance)) {
      return after
    }
  }

  return before
}

// Use physical pixels when available, with a CSS size and pixel ratio fallback.
function observeWidth(
  element: Element,
  callback: (width: number, displaySize: number) => void,
): ResizeObserver | null {
  if (typeof ResizeObserver === 'undefined') {
    return null
  }

  const observer = new ResizeObserver((entries) => {
    const entry = entries.at(-1)

    if (!entry) {
      return
    }

    const width = entry.contentRect?.width ?? entry.contentBoxSize?.[0]?.inlineSize ?? 0
    const height = entry.contentRect?.height ?? entry.contentBoxSize?.[0]?.blockSize ?? width
    const physical =
      entry.devicePixelContentBoxSize?.[0]?.inlineSize ?? width * (window.devicePixelRatio || 1)
    callback(physical, Math.min(width, height))
  })

  try {
    observer.observe(element, {
      box: 'device-pixel-content-box',
    })
  } catch {
    observer.observe(element)
  }

  return observer
}

export { PIXEL_TOLERANCE, stabilizeEyes, observeWidth }
