import { BloubBot } from "@meowsora/bloub-react";
import type { BloubBotProps, RenderStatus } from "@meowsora/bloub-react";
import { useState } from "react";

import { previewSize } from "../constants";
import { useText } from "../i18n";
import { useTheme } from "../theme";

function Avatar({ tiny = false, ...props }: BloubBotProps & { tiny?: boolean }) {
  const t = useText();
  const theme = useTheme();
  const [status, report] = useState<RenderStatus>();
  const unavailable = status === "error" || status === "unavailable";
  const messages = { error: t.renderError, unavailable: t.unavailable, lost: t.lost };
  const message = status && status !== "ready" && messages[status];
  const size = props.size ?? previewSize;

  return (
    <span
      className="avatar relative inline-grid shrink-0 grid-cols-1 grid-rows-1 place-items-center align-middle [&>canvas]:size-full"
      style={{ width: size, height: size }}
    >
      <BloubBot
        theme={theme}
        {...props}
        className={unavailable ? "invisible" : props.className}
        onRenderStatus={report}
      />

      {unavailable && (
        <img className="absolute w-2/3 place-self-center" alt="" src={"/bloub-" + theme + ".png"} />
      )}

      {message && !tiny && (
        <span className="absolute right-1/2 bottom-0 w-[min(240px,70vw)] translate-x-1/2 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-foreground">
          {message}
        </span>
      )}
    </span>
  );
}

export { Avatar };
