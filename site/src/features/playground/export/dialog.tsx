import { Dialog } from "@base-ui/react/dialog";
import { ACTIONS } from "@meowsora/bloub-core";
import { DownloadIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Choice, Direction } from "@/components/choice";
import { ActionButton } from "@/components/ui/button";
import { DialogContent } from "@/components/ui/dialog";
import { directional } from "@/constants";
import { useText } from "@/i18n";
import { useTheme } from "@/theme";

import type { ExportOptions } from "./render";

const formats = ["webp", "png"] as const;
const sizes = [128, 256, 512];
const animations = ["state", ...ACTIONS.map((action) => action.id)] as const;
const revokeDelay = 60_000;

function download(file: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = name;
  window.setTimeout(() => URL.revokeObjectURL(url), revokeDelay);
  link.click();
}

function ExportDialog({ settings, direction }: Pick<ExportOptions, "settings" | "direction">) {
  const t = useText();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportOptions["format"]>("webp");
  const [size, setSize] = useState(256);
  const [animation, setAnimation] = useState<ExportOptions["animation"]>("state");
  const [side, setSide] = useState(direction);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");
  const task = useRef<AbortController | null>(null);
  const busy = progress !== undefined;
  const fixedVoice =
    format === "webp" &&
    animation === "state" &&
    settings.state === "speak" &&
    settings.level !== undefined;
  const directed = animation !== "state" && directional.includes(animation);

  useEffect(() => () => task.current?.abort(), []);

  function toggle(next: boolean) {
    task.current?.abort();
    task.current = null;
    setProgress(undefined);
    setError("");
    if (next) {
      setSide(direction);
      setAnimation("state");
    }
    setOpen(next);
  }

  async function save() {
    if (task.current) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    task.current = controller;
    setError("");
    setProgress(0);
    try {
      const { renderAvatar } = await import("./render");
      const file = await renderAvatar(
        { settings, theme, format, size, animation, direction: directed ? side : undefined },
        signal,
        setProgress,
      );
      signal.throwIfAborted();
      const clip = animation === "state" ? settings.state : animation;
      download(file, `bloub-${settings.shape}-${settings.material}-${clip}-${size}.${format}`);
      setOpen(false);
    } catch (cause) {
      if (signal.aborted) {
        return;
      }
      if (
        format === "webp" &&
        cause instanceof DOMException &&
        cause.name === "NotSupportedError"
      ) {
        setError(t.webpUnavailable);
      } else {
        setError(t.exportFailed);
      }
    } finally {
      if (task.current === controller) {
        task.current = null;
        setProgress(undefined);
      }
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={toggle}>
      <Dialog.Trigger render={<ActionButton variant="ghost" />} aria-label={t.download}>
        <DownloadIcon />
        <span className="max-sm:hidden">{t.download}</span>
      </Dialog.Trigger>

      <DialogContent initialFocus={false} blur={false}>
        <div className="max-h-[78dvh] overflow-auto overscroll-contain p-5">
          <Dialog.Title className="pr-7 text-base font-semibold">{t.downloadAvatar}</Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] text-muted-foreground">
            {format === "webp" ? t.loopHint : t.posterHint}
          </Dialog.Description>

          <fieldset disabled={busy} className="my-5 grid min-w-0 gap-3 [&_select]:min-w-[150px]">
            <Choice
              label={t.format}
              options={formats}
              labels={{ webp: t.animatedWebP, png: "PNG" }}
              value={format}
              onChange={(value) => {
                setError("");
                setFormat(value);
              }}
            />

            <Choice label={t.size} options={sizes} suffix=" px" value={size} onChange={setSize} />

            <Choice
              label={t.animation}
              options={animations}
              labels={{ state: t.stateNames[settings.state], ...t.actionNames }}
              value={animation}
              onChange={setAnimation}
            />

            {directed && <Direction value={side} onChange={setSide} />}
          </fieldset>

          {(error || fixedVoice) && (
            <p className="mb-4 text-[13px] text-muted-foreground">{error || t.fixedVoiceHint}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            {busy && (
              <span className="mr-auto text-xs text-muted-foreground tabular-nums">
                {progress}%
              </span>
            )}
            <Dialog.Close render={<ActionButton variant="ghost" className="h-9 px-3" />}>
              {t.cancel}
            </Dialog.Close>
            <ActionButton className="h-9 px-4" disabled={busy} onClick={() => void save()}>
              {busy ? t.exporting : t.download}
            </ActionButton>
          </div>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}

export { ExportDialog };
