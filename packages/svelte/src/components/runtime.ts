import { createRawSnippet, onMount } from 'svelte'
import { renderRoot } from '#svg-root'

interface Avatar<Props> {
  renderToString(): string
  mount(root: { svg: SVGSVGElement }): { start(): void; update(props: Props): void; destroy(): void }
}

function renderSvg<Props>(avatar: Avatar<Props>, initial: Props) {
  let svg: SVGSVGElement
  let mounted: ReturnType<typeof avatar.mount> | undefined

  const root = createRawSnippet(() => ({
    render: () => renderRoot(avatar),
    setup(element) {
      svg = element as SVGSVGElement
      return () => mounted?.destroy()
    },
  }))

  onMount(() => {
    mounted = avatar.mount({ svg })
    // The first frame runs a custom layer, which can remove the component.
    mounted.start()
  })

  function update(next: Props) {
    if (next !== initial) {
      mounted?.update(next)
    }
  }

  return {
    root,
    update,
    get svg() {
      return svg
    },
  }
}

export { renderSvg }
