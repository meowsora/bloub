// @vitest-environment happy-dom
import { StrictMode } from 'react'
import type { ReactNode, RefObject } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { BloubBot } from './BloubBot.js'
import type { BloubBotRef } from './BloubBot.js'
import { createMotion, sampleMotion } from '@meowsora/bloub-core'
import { manualClock } from '../../../../tests/helpers/clock.js'

function mount() {
  const host = document.createElement('div')
  const root = createRoot(host)
  onTestFinished(() => root.unmount())

  function render(node: ReactNode) {
    flushSync(() => root.render(node))
  }

  return { host, render }
}

function botRef(): RefObject<BloubBotRef | null> {
  return { current: null }
}

describe('BloubBot React', () => {
  it('exposes the mounted SVG and cleans up the callback ref', () => {
    const { host, render } = mount()
    const cleanup = vi.fn()
    const ref = vi.fn((_bot: BloubBotRef | null) => cleanup)

    render(<BloubBot frozenAt={0} ref={ref} />)
    expect(ref.mock.calls[0]![0]?.svg).toBe(host.querySelector('svg'))
    expect(host.querySelector('mask path')?.getAttribute('d')).toBeTruthy()
    expect(cleanup).not.toHaveBeenCalled()
    render(null)
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it('updates the default SVG mask as playback advances', () => {
    const clock = manualClock()
    const { host, render } = mount()
    const thinking = createMotion({ state: 'thinking' })

    render(<BloubBot state="thinking" />)
    flushSync(() => clock.advance(0))
    expect(host.querySelector('mask path')?.getAttribute('d')).toBe(sampleMotion(thinking, 0).bodyPath)

    flushSync(() => clock.advance(50))
    expect(host.querySelector('mask path')?.getAttribute('d')).toBe(sampleMotion(thinking, 0.05).bodyPath)
  })

  it('only observes live avatars and cleans up a Strict Mode remount', () => {
    const clock = manualClock()
    const watched = new Set<Element>()

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        element?: Element

        observe(element: Element) {
          this.element = element
          watched.add(element)
        }

        disconnect() {
          if (this.element) {
            watched.delete(this.element)
          }
        }
      },
    )

    const bot = botRef()
    const { render } = mount()

    function update(frozenAt?: number) {
      render(
        <StrictMode>
          <BloubBot ref={bot} frozenAt={frozenAt} />
        </StrictMode>,
      )
    }

    update(1)
    const svg = bot.current!.svg
    expect(watched.size).toBe(0)
    expect(clock.running).toBe(false)
    update()
    expect(watched).toEqual(new Set([svg]))
    expect(clock.running).toBe(true)
    update(2)
    expect(bot.current!.svg).toBe(svg)
    expect(watched.size).toBe(0)
    expect(clock.running).toBe(false)
    update()
    render(null)
    expect(watched.size).toBe(0)
    expect(clock.running).toBe(false)
    expect(bot.current).toBeNull()
  })
})
