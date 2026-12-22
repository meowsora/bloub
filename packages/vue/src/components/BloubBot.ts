import { computed, defineComponent } from 'vue'
import type { PropType, SlotsType, VNodeChild } from 'vue'
import type { Block, GazeScript, StateId } from '@meowsora/bloub-core'
import { createPlayer, definedOptions, renderAvatar, snapshotCycle } from '@meowsora/bloub-core/runtime'
import type {
  AvatarOptions,
  AvatarProps,
  BlockPosition,
  BloubBotRef,
  BotLayerContext,
  InputProps,
  PlaybackChoice,
} from '@meowsora/bloub-core/runtime'
import { commonProps, svgNode, useAvatarId, usePlayer } from './runtime.js'
import type { InputComponent } from './runtime.js'

/** Playback and appearance of the flat Vue avatar. Use the layer slot for custom SVG. */
type BloubBotProps = InputProps<AvatarProps>

const Flat = defineComponent({
  name: 'BloubBot',
  props: {
    ...commonProps,
    paper: String,
    playing: Boolean,
    cycle: Array as PropType<readonly Block[]>,
    state: String as PropType<StateId>,
    gaze: Function as PropType<GazeScript | null>,
    gazeKey: [String, Number],
  },
  emits: {
    blockChange: (position: BlockPosition) => Number.isInteger(position.index),
  },
  slots: Object as SlotsType<{
    layer: BotLayerContext
  }>,
  expose: ['svg', 'seek', 'position'],
  setup(props, { slots, emit }) {
    const uid = useAvatarId()

    const options = computed(() =>
      definedOptions<AvatarOptions>({
        ...props,
        cycle: snapshotCycle(props.cycle),
        onBlockChange: (position) => emit('blockChange', position),
      }),
    )

    const player = createPlayer(options.value)
    const { svg, frame } = usePlayer(options, player)

    return {
      get svg() {
        return svg.value!
      },

      seek: player.seek,
      position: player.position,

      renderSvg() {
        return renderAvatar<VNodeChild>(
          svgNode,
          options.value,
          frame.value,
          uid.value,
          { ref: svg },
          slots.layer && { draw: slots.layer, hold: player.hold },
        )
      },
    }
  },

  render() {
    return this.renderSvg()
  },
})

const Open: InputComponent<typeof Flat> = Flat

// Runtime props cannot express that `state` and `cycle` exclude each other.
/** Renders an animated SVG. Template refs expose the SVG, seek and position. */
const BloubBot = Open as InputComponent<typeof Flat, PlaybackChoice>

export { BloubBot }
export type { BlockPosition, BloubBotProps, BloubBotRef, BotLayerContext }
