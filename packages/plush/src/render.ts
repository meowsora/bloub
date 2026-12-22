import { BODY_RADIUS, HALF_VIEWBOX } from '@meowsora/bloub-core'
import { r2, r4 } from '@meowsora/bloub-core/internal'
import { renderAvatar } from '@meowsora/bloub-core/runtime'
import type { SvgFactory } from '@meowsora/bloub-core/runtime'
import { eyeSize, lidMask } from './eyes.js'
import type { BallSprite, BodyImage, BodySprite, EyeSprite, PlushFrame, TexturedScene } from './scene.js'
import { TEXTURE_UNITS, layoutPad } from './slices.js'
import type { PadPiece } from './slices.js'

type ErrorHandler = (event: Pick<Event, 'target'>) => void

const bounds = {
  x: -HALF_VIEWBOX,
  y: -HALF_VIEWBOX,
  width: 2 * HALF_VIEWBOX,
  height: 2 * HALF_VIEWBOX,
}

// Width of the band in which a dissolving body is partly visible.
const BAND = 0.12
const BALL_SIZE = 0.8
const Z_STROKE = 0.24
const SEAM = '#1c1a1d'
const SEAM_SHADOW = 0.42
const SEAM_STROKE = 0.2

function r1(v: number) {
  return Math.round(v * 10) / 10
}

function bodyImage<Node>(h: SvgFactory<Node>, { url, crossOrigin }: BodyImage, mask?: string) {
  return h('image', {
    crossOrigin,
    href: url,
    ...bounds,
    mask: mask ? `url(#${mask})` : undefined,
  })
}

// Use a fixed noise field and animate its threshold to reveal the new body.
function dissolve<Node>(
  h: SvgFactory<Node>,
  { before, after, blend }: Extract<BodySprite, { kind: 'dissolve' }>,
  uid: string,
) {
  const slope = -1 / (0.4 * BAND)
  const origin = (blend * (1 + BAND) + 0.75) / BAND

  function filter(id: string, inverse: boolean) {
    const transfer = {
      type: 'linear',
      slope: inverse ? -slope : slope,
      intercept: inverse ? 1 - origin : origin,
    }

    return h(
      'filter',
      {
        id,
        filterUnits: 'userSpaceOnUse',
        primitiveUnits: 'userSpaceOnUse',
        ...bounds,
        colorInterpolationFilters: 'sRGB',
      },
      h('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.05', numOctaves: 4, seed: 7 }),
      h('feColorMatrix', { type: 'matrix', values: '1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1' }),
      h('feComponentTransfer', {}, h('feFuncR', transfer), h('feFuncG', transfer), h('feFuncB', transfer)),
    )
  }

  function mask(id: string, filterId: string) {
    return h(
      'mask',
      { id, maskUnits: 'userSpaceOnUse', ...bounds },
      h('rect', { ...bounds, filter: `url(#${filterId})` }),
    )
  }

  return h(
    'g',
    {},
    h(
      'defs',
      {},
      filter(`${uid}-fa`, true),
      filter(`${uid}-fb`, false),
      mask(`${uid}-ma`, `${uid}-fa`),
      mask(`${uid}-mb`, `${uid}-fb`),
    ),
    bodyImage(h, before, `${uid}-ma`),
    bodyImage(h, after, `${uid}-mb`),
  )
}

function renderBody<Node>(h: SvgFactory<Node>, body: BodySprite, uid: string) {
  switch (body.kind) {
    case 'image':
      return bodyImage(h, body.image)
    case 'dissolve':
      return dissolve(h, body, uid)
    case 'warp':
      return h('foreignObject', { ...bounds, ref: body.canvas.attach })
  }
}

function renderPad<Node>(
  h: SvgFactory<Node>,
  texture: string,
  pieces: readonly PadPiece[],
  opacity: number,
) {
  return h(
    'g',
    { opacity: opacity < 1 ? opacity : undefined },
    ...pieces.map((piece, key) =>
      h(
        'svg',
        {
          key,
          x: piece.x,
          y: piece.y,
          width: piece.w,
          height: piece.h,
          viewBox: piece.viewBox,
          preserveAspectRatio: 'none',
        },
        h('image', {
          href: texture,
          style: piece.style,
          width: TEXTURE_UNITS,
          height: TEXTURE_UNITS,
          preserveAspectRatio: 'none',
        }),
      ),
    ),
  )
}

function renderEye<Node>(
  h: SvgFactory<Node>,
  { eye, pad, texture, outgoing, fade, sleep, scale, dx, dy, pixel }: EyeSprite,
  id: string,
) {
  const { w, h: height } = eyeSize(eye)
  const ox = r4(pad.dx * BODY_RADIUS + dx)
  const oy = r4(pad.dy * BODY_RADIUS + dy)
  // Eyelids cover the texture during a blink, so only the closed seam is drawn flattened.
  const open = `matrix(${eye.axes.map(r4).join(',')},${r2(eye.x)},${r2(eye.y)})`
  const [transform, closed] = [open, eye.matrix].map(
    (matrix) => `translate(${ox},${oy}) ${matrix}${scale !== 1 ? ` scale(${scale})` : ''}`,
  )
  const groups: Node[] = []

  if (sleep < 1) {
    const content: Node[] = []
    const { pieces, extent } = layoutPad(pad, w, height, pixel)
    const lid = lidMask(eye.open, eye.rest, { x: w / 2, y: height / 2 }, extent)

    if (lid) {
      const cx = r4(ox + eye.x)
      const cy = r4(oy + eye.y)
      const bands = lid.bands.map((band, key) =>
        h('rect', {
          key,
          x: -r4(band.w),
          y: -r4(band.h),
          width: 2 * r4(band.w),
          height: 2 * r4(band.h),
          rx: r4(band.r),
          fill: '#fff',
          fillOpacity: band.alpha,
        }),
      )

      content.push(
        h(
          'mask',
          { id },
          h(
            'g',
            { transform: `translate(${cx},${cy}) scale(1,${r4(lid.s)}) translate(${-cx},${-cy})` },
            h('g', { transform }, ...bands),
          ),
        ),
      )
    }

    const layers: Node[] = []

    if (outgoing) {
      const old = layoutPad(outgoing.pad, w, height, pixel).pieces
      layers.push(renderPad(h, outgoing.texture, old, (1 - sleep) * (1 - fade)))
    }

    layers.push(renderPad(h, texture, pieces, (1 - sleep) * (outgoing ? fade : 1)))
    content.push(h('g', { transform, opacity: r4(eye.alpha) }, ...layers))
    groups.push(h('g', { mask: lid ? `url(#${id})` : undefined }, ...content))
  }

  if (sleep > 0) {
    groups.push(
      h(
        'g',
        { transform: closed, opacity: r4(eye.alpha) },
        h('path', {
          d: `M${r1(-eye.w / 2)},0Q0,${r1(eye.w * SEAM_SHADOW)} ${r1(eye.w / 2)},0`,
          fill: 'none',
          stroke: SEAM,
          strokeWidth: r1(eye.w * SEAM_STROKE),
          strokeLinecap: 'round',
          opacity: sleep,
        }),
      ),
    )
  }

  return h('g', { key: eye.side }, ...groups)
}

function renderBall<Node>(h: SvgFactory<Node>, { image, fill, x, y, r, opacity }: BallSprite) {
  if (!image) {
    return h('circle', {
      cx: r2(x),
      cy: r2(y),
      r: r4(r),
      fill,
      opacity: opacity === undefined ? undefined : r4(opacity),
    })
  }

  const radius = r / BALL_SIZE
  return h('image', {
    href: image,
    x: x - radius,
    y: y - radius,
    width: 2 * radius,
    height: 2 * radius,
    opacity,
  })
}

function renderZs<Node>(h: SvgFactory<Node>, { zs, ink }: TexturedScene) {
  return zs.map(({ x, y, size, opacity }) => {
    const half = (size * BODY_RADIUS) / 2
    const left = r1(x * BODY_RADIUS - half)
    const right = r1(x * BODY_RADIUS + half)
    const top = r1(y * BODY_RADIUS - half)
    const bottom = r1(y * BODY_RADIUS + half)

    return h('path', {
      d: `M${left},${top}H${right}L${left},${bottom}H${right}`,
      fill: 'none',
      stroke: ink,
      strokeWidth: r1(size * BODY_RADIUS * Z_STROKE),
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      opacity,
    })
  })
}

// Static SVG has no load callbacks. The opaque center of each required WebP
// supplies an alpha mask. Until every image paints, show the vector pose.
// Mounted players use decoded images directly and never pay for these masks.
function gateLayer<Node>(
  h: SvgFactory<Node>,
  { underlay, eyes, ink }: TexturedScene,
  uid: string,
  layer: Node,
) {
  const visible = eyes.filter(({ sleep }) => sleep < 1).map(({ texture }) => texture)
  const files = new Set([underlay!.url, ...visible])
  const readyId = uid + '-ready'
  const blackFilterId = uid + '-black'
  const placeholderId = uid + '-placeholder'
  let mask: string | undefined

  const masks = Array.from(files, (href, index) => {
    const id = uid + '-texture-' + index
    const image = h('image', {
      id: index === files.size - 1 ? readyId : undefined,
      href,
      mask,
      x: -8 * HALF_VIEWBOX,
      y: -8 * HALF_VIEWBOX,
      width: 16 * HALF_VIEWBOX,
      height: 16 * HALF_VIEWBOX,
      preserveAspectRatio: 'none',
    })
    mask = 'url(#' + id + ')'
    return h(
      'mask',
      { id, key: id, maskUnits: 'userSpaceOnUse', ...bounds, style: { maskType: 'alpha' } },
      image,
    )
  })

  // The last sample paints only when every required texture is available.
  // Paint its alpha in black over white to hide the entire vector pose, even
  // where the finished fur is translucent. Bound the filter to the viewBox.
  const blackFilter = h(
    'filter',
    { id: blackFilterId, filterUnits: 'userSpaceOnUse', ...bounds },
    h('feColorMatrix', { type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' }),
  )
  const placeholderMask = h(
    'mask',
    { id: placeholderId, maskUnits: 'userSpaceOnUse', ...bounds, style: { maskType: 'luminance' } },
    h('rect', { ...bounds, fill: 'white' }),
    h('use', { href: '#' + readyId, filter: 'url(#' + blackFilterId + ')' }),
  )

  return h(
    'g',
    {},
    h('defs', {}, ...masks, blackFilter, placeholderMask),
    h(
      'g',
      { transform: 'scale(0.8)', mask: 'url(#' + placeholderId + ')' },
      h('path', { d: underlay!.bodyPath, fill: ink }),
      ...underlay!.eyes.map((eye) =>
        h('path', {
          key: eye.side,
          d: eye.d,
          transform: eye.matrix,
          fill: '#fff',
          opacity: r4(eye.alpha),
        }),
      ),
    ),
    h('g', { mask }, layer),
  )
}

function renderScene<Node>(h: SvgFactory<Node>, scene: TexturedScene, uid: string, onError: ErrorHandler) {
  const { eyes, body, opacity, sx, sy, dots, badge, key, underlay } = scene
  const layer = h(
    'g',
    { key },
    h(
      'g',
      {
        onErrorCapture: onError,
        opacity,
        transform: sx === 1 && sy === 1 ? undefined : `scale(${sx},${sy})`,
      },
      renderBody(h, body, uid),
      ...eyes.map((sprite) => renderEye(h, sprite, `${uid}-eyelid-${sprite.eye.side}`)),
    ),
    ...dots.map((dot) => renderBall(h, dot)),
    ...renderZs(h, scene),
    ...(badge ? [renderBall(h, badge)] : []),
  )

  return underlay ? gateLayer(h, scene, uid, layer) : layer
}

/** Draw a committed frame with any SVG node factory. */
function renderPlush<Node, Element extends Node = Node>(
  h: SvgFactory<Node, Element>,
  { size, label, pose, scene }: Pick<PlushFrame, 'size' | 'label' | 'pose' | 'scene'>,
  uid: string,
  attributes: Record<string, unknown>,
  onError: ErrorHandler,
): Element {
  const props = { ...(size !== undefined && { size }), ariaLabel: label }

  if (scene.kind === 'flat') {
    return renderAvatar(h, { ...props, color: scene.ink }, scene.pose, uid, attributes)
  }

  const layer = {
    hold() {},
    draw: () => (scene.kind === 'textured' ? renderScene<Node>(h, scene, uid, onError) : h('g', {})),
  }

  return renderAvatar(h, props, pose, uid, attributes, layer)
}

export { renderPlush }
