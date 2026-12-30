import { DEFAULT_SIZE, mountAvatar } from "@meowsora/bloub-core/player";
import type { AvatarHandle, AvatarOptions, MountedAvatar } from "@meowsora/bloub-core/player";
import { spread } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createEffect, deep, omit, onCleanup } from "solid-js";

/** Avatar options and canvas props. */
type BloubBotProps = AvatarOptions & {
  /** CSS classes on the canvas. */
  class?: JSX.ClassValue;
  /** Inline canvas styles. Use size for the display dimensions. */
  style?: JSX.CSSProperties | string | undefined;
  /** Receive the mounted canvas and playback controls. */
  ref?: ((handle: AvatarHandle) => void) | undefined;
};

/** Bind reactive props to one canvas for the lifetime of the Solid owner. */
function BloubBot(props: BloubBotProps) {
  const canvas = document.createElement("canvas");
  const options = omit(props, "class", "style", "ref");
  let player: MountedAvatar | undefined;

  spread(canvas, () => {
    const side = (props.size ?? DEFAULT_SIZE) + "px";
    const style =
      typeof props.style === "string"
        ? props.style + ";width:" + side + ";height:" + side
        : { ...props.style, width: side, height: side };

    return { class: props.class, style };
  });

  // Read nested stores during tracking, before passing a snapshot to the player.
  createEffect(
    () => {
      const next = { ...options };
      next.view = deep(next.view);
      next.speech = deep(next.speech);
      return next;
    },
    (next) => {
      if (player) {
        player.update(next);
      } else {
        player = mountAvatar(canvas, next);
      }
    },
  );

  const handle: AvatarHandle = {
    canvas,
    play: (action, direction) => player?.play(action, direction),
    replay: () => player?.replay(),
  };

  createEffect(
    () => props.ref,
    (ref) => {
      ref?.(handle);
    },
  );

  onCleanup(() => player?.destroy());

  return canvas;
}

export { BloubBot };
export type { BloubBotProps };
