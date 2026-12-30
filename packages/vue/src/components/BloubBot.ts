import { DEFAULT_SIZE, mountAvatar } from "@meowsora/bloub-core/player";
import type { AvatarHandle, AvatarOptions, MountedAvatar } from "@meowsora/bloub-core/player";
import { defineComponent, h, onBeforeUnmount, useTemplateRef, watchPostEffect } from "vue";
import type { HTMLAttributes, PropType } from "vue";

/** Avatar options and styles applied to the canvas by Vue. */
type BloubBotProps = AvatarOptions & Pick<HTMLAttributes, "class" | "style">;

/** Presets use string IDs. Custom definitions use objects. */
const preset = [String, Object];

/** Declare every player option so only canvas attributes fall through to the DOM. */
const options = {
  material: { type: Object as PropType<AvatarOptions["material"]>, required: true },
  state: preset as PropType<AvatarOptions["state"]>,
  level: Number as PropType<AvatarOptions["level"]>,
  speech: Object as PropType<AvatarOptions["speech"]>,
  size: Number as PropType<AvatarOptions["size"]>,
  shape: preset as PropType<AvatarOptions["shape"]>,
  expression: preset as PropType<AvatarOptions["expression"]>,
  view: preset as PropType<AvatarOptions["view"]>,
  theme: String as PropType<AvatarOptions["theme"]>,
  color: preset as PropType<AvatarOptions["color"]>,
  follow: Boolean as PropType<AvatarOptions["follow"]>,
  maxFps: Number as PropType<AvatarOptions["maxFps"]>,
  paused: Boolean as PropType<AvatarOptions["paused"]>,
  onMaterialError: Function as PropType<AvatarOptions["onMaterialError"]>,
  onRenderStatus: Function as PropType<AvatarOptions["onRenderStatus"]>,
} as const satisfies Record<keyof AvatarOptions, unknown>;

/** Render a transparent canvas and expose playback controls through a template ref. */
const BloubBot = defineComponent({
  name: "BloubBot",
  props: options,
  setup(props): AvatarHandle {
    const element = useTemplateRef<HTMLCanvasElement>("surface");
    let player: MountedAvatar | undefined;

    watchPostEffect(() => {
      if (player) {
        player.update(props);
      } else if (element.value) {
        player = mountAvatar(element.value, props);
      }
    });

    onBeforeUnmount(() => player?.destroy());

    return {
      get canvas() {
        return element.value!;
      },
      play(action, direction) {
        player?.play(action, direction);
      },
      replay() {
        player?.replay();
      },
    };
  },
  render() {
    const side = (this.size ?? DEFAULT_SIZE) + "px";
    return h("canvas", { ref: "surface", style: { width: side, height: side } });
  },
});

export { BloubBot };
export type { BloubBotProps };
