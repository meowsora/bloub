import { sampleMotion } from '@meowsora/bloub-core'
import { equalContent, stabilizeEyes } from '@meowsora/bloub-core/runtime'
import type { AvatarFrame } from '@meowsora/bloub-core/runtime'
import type { PlushLook } from './appearance.js'
import { dotsVisibility, padFadeLevel, settledEffects } from './effects.js'
import { changeFrame, visibleBody } from './presentation.js'
import type { TexturedBody } from './presentation.js'
import { requiredEyes } from './requirements.js'
import { composeScene } from './scene.js'
import type { BodySprite, PlushFrame, PlushScene } from './scene.js'
import { isFlat, isFrozen, padsFor, settledPose, stateOf, visibleLook } from './stage.js'
import type { Stage } from './stage.js'
import { imageRequest } from './textures.js'
import type { Textures } from './textures.js'
import { FINAL_FRAME } from './transition.js'

function samplePose(stage: Stage, look: PlushLook, last: PlushFrame | undefined): AvatarFrame {
  const { props, clock, motion, tolerance } = stage
  const frozen = isFrozen(props)
  const sampled = frozen
    ? settledPose(stage, look, isFlat(stage))
    : { pose: sampleMotion(motion, clock), time: clock, clock }

  if (props.eyeScale === 0) {
    sampled.pose.eyes = []
  } else if (last && !frozen) {
    sampled.pose.eyes = stabilizeEyes(last.pose.pose.eyes, sampled.pose.eyes, tolerance)
  }

  return sampled
}

function bodySprite({ presentation, clock }: Stage, image: TexturedBody): BodySprite {
  if (presentation.kind !== 'changing') {
    return { kind: 'image', image }
  }

  const { from: before, to: after, warp } = presentation
  const { body, blend } = changeFrame(presentation, clock)

  if (body !== 'both') {
    return { kind: 'image', image }
  }

  return warp ? { kind: 'warp', canvas: warp.canvas, blend } : { kind: 'dissolve', before, after, blend }
}

function drawScene(stage: Stage, look: PlushLook, sampled: AvatarFrame, textures: Textures): PlushScene {
  const { props, mounted, presentation, clock, attempt, displaySize } = stage
  const { eyeScale = 1, size = 320 } = props

  if (!mounted && (look.tinted || !props.assetBase)) {
    return { kind: 'empty' }
  }

  const { pose, time } = sampled
  const state = stateOf(props)
  const pads = padsFor(state, look)
  const effects = isFrozen(props) ? settledEffects(state) : stage.effects
  const outgoing = padFadeLevel(effects.pads, time) < 1 ? effects.pads.from : null

  // The live pose may need a different orientation during a morph or a lid fade.
  const incomplete =
    mounted &&
    dotsVisibility(effects.zs, time) < 1 &&
    requiredEyes(look, pads, pose.eyes, outgoing).some(
      (url) => textures.status(imageRequest(url), attempt) !== 'ready',
    )

  if (isFlat(stage) || incomplete) {
    return { kind: 'flat', ink: look.ink, pose: sampled }
  }

  const body = visibleBody(presentation, clock) ?? { look, url: look.source }
  return composeScene(pose, {
    look,
    body: bodySprite(stage, body),
    step: presentation.kind === 'changing' ? changeFrame(presentation, clock) : FINAL_FRAME,
    pads,
    effects,
    time,
    eyeScale,
    size: displaySize ?? size,
    hosted: mounted ? null : body.url,
    read: (request) => textures.read<string>(request),
  })
}

/** Resolve a stage into a frame, or return the last one when it would look the same. */
function drawFrame(stage: Stage, textures: Textures, last?: PlushFrame): PlushFrame {
  const { size, ariaLabel: label = 'Animated plush Bloub avatar' } = stage.props
  const look = visibleLook(stage)
  const pose = samplePose(stage, look, last)
  const scene = drawScene(stage, look, pose, textures)
  const same = last && size === last.size && label === last.label && equalContent(scene, last.scene)
  return same ? last : { size, label, pose, scene }
}

export { drawFrame }
