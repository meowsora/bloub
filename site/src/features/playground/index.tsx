import type { ActionId, ActionDirection, AvatarHandle } from "@meowsora/bloub-react";
import { cn } from "cn";
import { PauseIcon, PlayIcon, RotateCcwIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { Avatar } from "@/components/avatar";
import { ActionButton } from "@/components/ui/button";
import { directional } from "@/constants";
import { localized, useText } from "@/i18n";
import { initialSettings, avatarOptions } from "@/settings";
import type { Settings } from "@/settings";
import { useMedia } from "@/theme";

import { Controls } from "./controls";
import { ExportDialog } from "./export/dialog";

const compactQuery = "(max-width: 959px)";

function Playground() {
  const t = useText();
  const [settings, setSettings] = useState(initialSettings);
  const compact = useMedia(compactQuery, true);

  const bot = useRef<AvatarHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [paused, pause] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [side, setSide] = useState<ActionDirection>();

  const expanded = !compact || sheetOpen;
  const disabled = paused ? t.resume : settings.state === "sleep" ? t.sleeping : "";

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  useLayoutEffect(() => {
    const area = stage.current!;

    const center = () => {
      area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2;
      area.scrollTop = (area.scrollHeight - area.clientHeight) / 2;
    };

    const observer = new ResizeObserver(center);
    observer.observe(area);
    observer.observe(area.firstElementChild!);

    return () => observer.disconnect();
  }, []);

  function trigger(action: ActionId) {
    bot.current?.play(action, directional.includes(action) ? side : undefined);
  }

  function previewVoice() {
    if (settings.level !== undefined) {
      update({ level: undefined });
      bot.current?.replay();
    }
  }

  return (
    <main
      className={cn(
        "relative grid h-[calc(100dvh-var(--header-height))] grid-rows-1 overflow-hidden px-(--edge) pt-(--edge) pb-(--bottom)",
        "[--edge:16px] [--bottom:calc(var(--edge)+env(safe-area-inset-bottom))] wide:[--edge:24px] wide:[--rail:316px]",
        "[--sheet-height:min(41dvh,420px)] low-landscape:[--sheet-height:calc(100dvh-var(--header-height)-var(--edge)-var(--bottom))]",
      )}
    >
      <h1 className="sr-only">Bloub {t.playground}</h1>

      <section
        className={cn(
          "grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] transition-[margin] duration-240 ease-ui wide:mr-[calc(var(--rail)+var(--edge))]",
          compact &&
            sheetOpen &&
            "mb-[calc(var(--sheet-height)+8px)] low-landscape:mr-[50%] low-landscape:mb-0",
        )}
        aria-label={t.preview}
      >
        <div
          ref={stage}
          className="overflow-auto overscroll-contain [scrollbar-width:thin] max-wide:[container-type:size]"
        >
          <div className="grid min-h-full w-max min-w-full place-content-center max-wide:**:max-h-[100cqmin] max-wide:**:max-w-[100cqmin]">
            <Avatar {...avatarOptions(settings)} ref={bot} paused={paused} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-0.75 py-1 *:h-9 *:rounded-full *:text-[13px] max-sm:*:px-2.25 max-sm:*:text-xs wide:gap-2 wide:pt-3.5 *:data-[variant=ghost]:text-muted-foreground *:data-[variant=ghost]:hover:text-foreground">
          <ActionButton variant="ghost" onClick={() => pause(!paused)}>
            {paused ? (
              <PlayIcon data-icon="inline-start" />
            ) : (
              <PauseIcon data-icon="inline-start" />
            )}
            <span className="max-[360px]:sr-only">{paused ? t.play : t.pause}</span>
          </ActionButton>

          <ActionButton
            variant="ghost"
            onClick={() => {
              pause(false);
              bot.current?.replay();
            }}
          >
            <RotateCcwIcon data-icon="inline-start" />
            <span className="max-[360px]:sr-only">{t.replay}</span>
          </ActionButton>

          <ExportDialog settings={settings} direction={side} />

          {compact && !sheetOpen && (
            <ActionButton onClick={() => setSheetOpen(true)}>
              <SlidersHorizontalIcon data-icon="inline-start" />
              {t.controls}
            </ActionButton>
          )}
        </div>
      </section>

      {expanded && (
        <aside
          className={cn(
            "animate-in fade-in slide-in-from-bottom-3 duration-240 ease-ui absolute inset-x-(--edge) bottom-(--bottom) mx-auto flex flex-col overflow-hidden rounded-2xl border bg-popover shadow-panel",
            "h-(--sheet-height) max-w-[560px] low-landscape:left-1/2",
            "wide:top-(--edge) wide:left-auto wide:h-auto wide:max-h-fit wide:w-(--rail)",
          )}
          aria-label={t.controls}
        >
          {compact && (
            <div className="flex items-center justify-between gap-2 border-b py-1.5 pr-4 pl-5 text-sm font-medium">
              {t.controls}
              <ActionButton
                size="icon-sm"
                variant="ghost"
                aria-label={t.close}
                onClick={() => setSheetOpen(false)}
              >
                <XIcon />
              </ActionButton>
            </div>
          )}

          <Controls {...{ settings, update, disabled, trigger, previewVoice, side, setSide }} />
        </aside>
      )}
    </main>
  );
}

export default localized(Playground);
