import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { Player } from '@meowsora/bloub-core/runtime'

/** Drive an SVG rendered by React. Pass stable props to avoid redundant player updates. */
function usePlayer<Props, Frame>(props: Props, player: Player<Props, Frame>) {
  const element = useRef<SVGSVGElement>(null)
  const frame = useSyncExternalStore(player.subscribe, player.frame, player.frame)

  useLayoutEffect(() => player.update(props), [player, props])

  useLayoutEffect(() => {
    const binding = player.bind(element.current!)
    binding.start()
    return binding.dispose
  }, [player])

  return { element, frame }
}

export { usePlayer }
