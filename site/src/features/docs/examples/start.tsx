import { flat } from "@meowsora/bloub-react";
import type { StateId } from "@meowsora/bloub-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { avatarExamples } from "@/components/avatar-code";
import { Code } from "@/components/code";
import { localized, useText } from "@/i18n";
import { useTheme } from "@/theme";

import { DemoButton, Toolbar } from "../demo";

const firstStates = ["idle", "think"] as const;

const firstSize = 128;

function QuickStart({ children }: { children: ReactNode }) {
  const t = useText();
  const [state, setState] = useState<StateId>("idle");
  const options = {
    material: flat,
    shape: "cloud",
    state,
    size: firstSize,
    theme: useTheme(),
  } as const;

  return (
    <>
      <Code
        layout="command"
        vanilla="pnpm add @meowsora/bloub-core"
        react="pnpm add @meowsora/bloub-react"
        vue="pnpm add @meowsora/bloub-vue"
        svelte="pnpm add @meowsora/bloub-svelte"
        solid="pnpm add @meowsora/bloub-solid"
      />

      {children}

      <div className="flex flex-wrap items-center justify-center gap-x-6 rounded-xl bg-muted px-3 py-2">
        <Avatar {...options} />

        <Toolbar className="py-2">
          {firstStates.map((id) => (
            <DemoButton key={id} aria-pressed={state === id} onClick={() => setState(id)}>
              {t.stateNames[id]}
            </DemoButton>
          ))}
        </Toolbar>
      </div>

      <Code {...avatarExamples(options)} />
    </>
  );
}

export default localized(QuickStart);
