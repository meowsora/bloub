import { attributes, createDom, node, uniqueId } from '@meowsora/bloub-core/dom'
import type { Appearance, Child, SvgNode } from '@meowsora/bloub-core/dom'
import type { PlushProps } from './appearance.js'
import { renderPlush } from './render.js'
import type { PlushFrame } from './scene.js'
import { createPlushPlayer } from './session.js'

/** Texture, animation and root SVG options for the DOM renderer. */
type PlushOptions = PlushProps & Appearance

/** Prepare a textured avatar for server rendering or client mounting. */
function createPlushDom(initial: PlushOptions, assets: Readonly<Record<string, string>>, uid = uniqueId()) {
  const player = createPlushPlayer(initial, assets)

  const avatar = createDom<PlushOptions, PlushFrame>(
    initial,
    player,
    {
      render: (props, frame, id) =>
        renderPlush<Child, SvgNode>(node, frame, id, attributes(props), player.handleImageError),
    },
    uid,
  )

  return { ...avatar, retry: player.retry }
}

export { createPlushDom }
export type { PlushOptions }
