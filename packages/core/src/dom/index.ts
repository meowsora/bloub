import { createPlayer } from '../runtime/player.js'
import { renderAvatar } from '../runtime/render.js'
import type { AvatarOptions, BotLayerContext, Player } from '../runtime/types.js'
import { node, patch, release, serialize, uniqueId } from './svg.js'
import type { Child, SvgNode } from './svg.js'

/** DOM options common to both avatar styles. */
interface Appearance {
  /** CSS classes for the root SVG. */
  className?: string
  /** Inline CSS for the root SVG. */
  style?: string
}

/** Mount an avatar inside this element, preserving existing content. */
interface MountOptions {
  /** The container that will receive the SVG. */
  target: Element
}

interface FrameRenderer<Props, Frame> {
  render(props: Props, frame: Frame, uid: string): SvgNode
  /** Runs after the SVG matches the latest frame. */
  afterRender?(): void
}

type Root = MountOptions | { svg: SVGSVGElement }

/** Custom artwork for a DOM-rendered flat avatar. */
interface FlatLayer {
  /** Draw into a persistent SVG group between the orbit paths in the browser. */
  layer?: (context: BotLayerContext, group: SVGGElement) => void
}

/** Appearance, playback and an optional custom layer for a DOM-rendered flat avatar. */
interface FlatOptions extends AvatarOptions, FlatLayer, Appearance {}

function attributes(props: Appearance) {
  return {
    class: props.className,
    style: props.style,
  }
}

function mountSvg(root: Root, tree: SvgNode) {
  const target = 'svg' in root ? root.svg : root.target

  if (!target || target.nodeType !== 1) {
    throw new TypeError('Bloub requires a target element')
  }

  if ('svg' in root) {
    // The framework keeps the root across hydration and teardown.
    root.svg.replaceChildren()
    patch(root.svg, tree, undefined, root.svg)
    return root.svg
  }

  const svg = patch(target, tree) as SVGSVGElement
  target.appendChild(svg)
  return svg
}

/** Render a player into an existing SVG or a new SVG inside a container. */
function createDom<Props, Frame>(
  initial: Props,
  player: Player<Props, Frame>,
  renderer: FrameRenderer<Props, Frame>,
  uid: string,
) {
  function render() {
    return renderer.render(initial, player.frame(), uid)
  }

  function preview() {
    const tree = render()
    return { attributes: tree.attributes, content: tree.children.map(serialize).join('') }
  }

  /** Draw the first frame. Keep the returned `destroy` before calling `start`, which can run app code. */
  function mount(root: Root) {
    let props = initial
    let tree = render()
    let destroyed = false
    const svg = mountSvg(root, tree)
    const binding = player.bind(svg)
    const unsubscribe = player.subscribe(draw)

    function draw() {
      if (destroyed) {
        return
      }

      const next = renderer.render(props, player.frame(), uid)
      patch(svg, next, tree)
      tree = next
      renderer.afterRender?.()
    }

    function start() {
      try {
        renderer.afterRender?.()
        binding.start()
      } catch (error) {
        destroy()
        throw error
      }
    }

    // Each adapter supplies a complete set of props, regardless of who owns the SVG.
    function update(next: Props) {
      if (destroyed) {
        return
      }

      props = next
      const before = tree
      player.update(props)

      // Color, label and size changes can leave the sampled frame untouched.
      if (before === tree) {
        draw()
      }
    }

    function destroy() {
      if (destroyed) {
        return
      }

      destroyed = true
      unsubscribe()
      binding.dispose()
      release(tree)

      if ('target' in root) {
        svg.remove()
      }
    }

    return { svg, start, update, destroy, active: () => !destroyed }
  }

  return { preview, mount, renderToString: () => serialize(render()) }
}

/** Prepare a flat avatar for server rendering or client mounting. */
function createFlatDom(initial: FlatOptions, uid = uniqueId()) {
  const player = createPlayer(initial)
  let drawLayer: (() => void) | undefined

  const avatar = createDom<FlatOptions, ReturnType<typeof player.frame>>(
    initial,
    player,
    {
      render(props, frame, id) {
        const { layer } = props

        return renderAvatar<Child, SvgNode>(
          node,
          props,
          frame,
          id,
          attributes(props),
          layer && {
            hold: player.hold,
            draw: (context) =>
              node('g', {
                key: 'custom',
                ref(group: SVGGElement) {
                  drawLayer = () => layer(context, group)
                },
              }),
          },
        )
      },

      afterRender() {
        // A layer can update the avatar synchronously. Finish patching its tree first.
        const run = drawLayer
        drawLayer = undefined
        run?.()
      },
    },
    uid,
  )

  return { ...avatar, seek: player.seek, position: player.position }
}

export { attributeName } from './svg.js'
export { attributes, createDom, createFlatDom, node, uniqueId }
export type { Appearance, Child, FlatLayer, FlatOptions, MountOptions, SvgNode }
