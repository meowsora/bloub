import { mountAvatar } from "@meowsora/bloub-core/player";
import type { AvatarHandle, AvatarOptions, MountedAvatar } from "@meowsora/bloub-core/player";
import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { CSSProperties, Ref } from "react";

/** Avatar options and canvas props. */
type BloubBotProps = AvatarOptions & {
  /** CSS classes on the canvas. */
  className?: string | undefined;
  /** Inline styles on the canvas. Use size for the display dimensions. */
  style?: CSSProperties | undefined;
  /** Exposes the mounted canvas and playback controls. */
  ref?: Ref<AvatarHandle> | undefined;
};

/** Render an avatar in a single transparent canvas. */
function BloubBot({ className, style, ref, ...options }: BloubBotProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<MountedAvatar>(null);

  useLayoutEffect(() => {
    if (player.current) {
      player.current.update(options);
    } else {
      player.current = mountAvatar(canvas.current!, options);
    }
  });

  useLayoutEffect(() => {
    return () => {
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      canvas: canvas.current!,
      play: (action, direction) => player.current?.play(action, direction),
    }),
    [],
  );

  return <canvas ref={canvas} className={className} style={style} />;
}

export { BloubBot };
export type { BloubBotProps };
