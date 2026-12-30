import { ACTIONS, flat } from "@meowsora/bloub-react";
import type { ActionDirection, AvatarHandle } from "@meowsora/bloub-react";
import { RotateCcwIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Avatar } from "@/components/avatar";
import { playExamples } from "@/components/avatar-code";
import { Direction } from "@/components/choice";
import { Code } from "@/components/code";
import { demoSize, directional } from "@/constants";
import { localized, useText } from "@/i18n";

import { Demo, DemoButton, Toolbar } from "../demo";

function Gestures() {
  const t = useText();
  const ref = useRef<AvatarHandle>(null);
  const [action, setAction] = useState<(typeof ACTIONS)[number]>(ACTIONS[0]!);
  const [direction, setDirection] = useState<ActionDirection>();

  const canDirect = directional.includes(action.id);

  function trigger(item: typeof action, side?: ActionDirection) {
    setAction(item);
    ref.current?.play(item.id, directional.includes(item.id) ? side : undefined);
  }

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <Demo
        preview={
          <>
            <Avatar material={flat} ref={ref} size={demoSize} />
            <small>
              {t.actionNames[action.id]} · {action.duration} s
            </small>
          </>
        }
      >
        <Toolbar>
          {ACTIONS.map((item) => (
            <DemoButton
              key={item.id}
              aria-pressed={item.id === action.id}
              onClick={() => trigger(item, direction)}
            >
              {item.id}
            </DemoButton>
          ))}

          <Toolbar className="mt-2.5 basis-full">
            <Direction
              disabled={!canDirect}
              value={direction}
              onChange={(next) => {
                setDirection(next);
                trigger(action, next);
              }}
            />

            <DemoButton onClick={() => trigger(action, direction)}>
              <RotateCcwIcon />
              {t.replay}
            </DemoButton>
          </Toolbar>
        </Toolbar>
      </Demo>

      <Code {...playExamples(action.id, canDirect ? direction : undefined)} />
    </div>
  );
}

export default localized(Gestures);
