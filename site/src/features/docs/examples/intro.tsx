import { flat } from "@meowsora/bloub-react";
import type { ShapeId, StateId } from "@meowsora/bloub-react";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { galleryExpressions } from "@/constants";
import { localized, useText } from "@/i18n";
import { supportsFollow } from "@/settings";
import { useTheme } from "@/theme";

import { ExampleCode } from "../demo";

const avatarSize = 146;

const cast = [
  { shape: "triangle", state: "idle" },
  { shape: "cloud", state: "think" },
  { shape: "squircle", state: "work" },
  { shape: "octopus", state: "listen" },
  { shape: "diamond", state: "speak" },
] satisfies { shape: ShapeId; state: StateId }[];

function Intro() {
  const theme = useTheme();
  const t = useText();
  const [selected, setSelected] = useState(cast[2]!);

  const options = (agent: (typeof cast)[number]) => ({
    ...agent,
    material: flat,
    expression: galleryExpressions[agent.shape],
    follow: supportsFollow(agent.state),
    theme,
    size: avatarSize,
  });

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-muted px-1 py-5">
        {cast.map((agent) => (
          <button
            key={agent.shape}
            className="flex w-[29%] flex-col items-center justify-center rounded-xl pb-3 text-[13px] hover:bg-background hover:shadow-panel aria-pressed:bg-background aria-pressed:shadow-panel min-[44rem]:w-[18%] [&_:is(.avatar,canvas)]:aspect-square [&_:is(.avatar,canvas)]:h-auto! [&_:is(.avatar,canvas)]:max-w-full"
            title={t.shapeNames[agent.shape]}
            aria-pressed={agent === selected}
            onClick={() => setSelected(agent)}
          >
            <Avatar {...options(agent)} />
            <span>{t.stateNames[agent.state]}</span>
          </button>
        ))}
      </div>

      <ExampleCode options={options(selected)} />
    </div>
  );
}

export default localized(Intro);
