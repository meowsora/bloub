import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import { XIcon } from "lucide-react";

import { useText } from "../../i18n";
import { ActionButton } from "./button";

function DialogContent({
  children,
  sheet = false,
  blur = true,
  ...props
}: Dialog.Popup.Props & { sheet?: boolean; blur?: boolean }) {
  const t = useText();

  return (
    <Dialog.Portal>
      <Dialog.Backdrop
        className={cn(
          "fixed inset-0 z-50 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          blur ? "bg-black/10 supports-backdrop-filter:backdrop-blur-xs" : "bg-black/25",
        )}
      />

      <Dialog.Popup
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover text-sm text-popover-foreground outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          sheet
            ? "inset-y-0 left-0 w-3/4 max-w-sm overflow-auto border-r p-6 shadow-lg duration-200 [scrollbar-width:thin] data-open:slide-in-from-left-10 data-closed:slide-out-to-left-10"
            : "top-[18%] left-1/2 max-h-[85dvh] w-[min(520px,100vw-32px)] -translate-x-1/2 overflow-hidden rounded-2xl shadow-panel ring-1 ring-foreground/10 duration-160 data-open:zoom-in-95 data-closed:zoom-out-95",
        )}
        {...props}
      >
        {children}

        <Dialog.Close
          aria-label={t.close}
          render={
            <ActionButton
              variant="ghost"
              className={cn("absolute", sheet ? "top-3 right-3" : "top-2 right-2")}
              size="icon-sm"
            />
          }
        >
          <XIcon />
        </Dialog.Close>
      </Dialog.Popup>
    </Dialog.Portal>
  );
}

export { DialogContent };
