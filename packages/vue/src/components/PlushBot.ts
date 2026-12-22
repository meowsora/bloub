import { computed, defineComponent } from 'vue'
import type { PropType, VNodeChild } from 'vue'
import { definedOptions } from '@meowsora/bloub-core/runtime'
import type { InputProps } from '@meowsora/bloub-core/runtime'
import { ASSET_URLS } from '#textures'
import { createPlushPlayer, renderPlush } from '@meowsora/bloub-plush'
import type {
  PlushBotRef,
  PlushCharacterId,
  PlushProps,
  PlushState,
  PlushTransition,
} from '@meowsora/bloub-plush'
import { commonProps, svgNode, useAvatarId, usePlayer } from './runtime.js'
import type { InputComponent } from './runtime.js'

/** Appearance, texture loading and playback controls for a plush Vue avatar. */
type PlushBotProps = InputProps<PlushProps>

const Plush = defineComponent({
  name: 'PlushBot',
  props: {
    ...commonProps,
    character: String as PropType<PlushCharacterId>,
    state: String as PropType<PlushState>,
    transition: String as PropType<PlushTransition>,
    eyeScale: Number,
    assetBase: String,
    onTextureStatus: Function as PropType<PlushProps['onTextureStatus']>,
  },
  expose: ['svg', 'retry'],
  setup(props) {
    const uid = useAvatarId()
    const options = computed(() => definedOptions<PlushProps>(props))
    const player = createPlushPlayer(options.value, ASSET_URLS)
    const { svg, frame } = usePlayer(options, player)

    return {
      get svg() {
        return svg.value!
      },

      retry: player.retry,

      renderSvg() {
        return renderPlush<VNodeChild>(
          svgNode,
          frame.value,
          uid.value,
          { ref: svg },
          player.handleImageError,
        )
      },
    }
  },

  render() {
    return this.renderSvg()
  },
})

/** Renders a textured character preset or a custom shape and color. Template refs expose the SVG and retry. */
const PlushBot: InputComponent<typeof Plush> = Plush

export { PlushBot }
export type { PlushBotProps, PlushBotRef }
