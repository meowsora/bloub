import { COLORS, EXPRESSIONS, SHAPES, STATES, flat } from "@meowsora/bloub-react";
import type { BloubBotProps, View } from "@meowsora/bloub-react";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { ThemeSwitch } from "@/components/header";
import { demoSize, views } from "@/constants";
import { localized, useText } from "@/i18n";
import { useTheme } from "@/theme";

import { Demo, DemoButton, ExampleCode, Toolbar } from "../demo";

const choices = { shape: SHAPES, expression: EXPRESSIONS, color: COLORS, state: STATES };

const sizes = [16, 24, 40, 64, 96, 144];

function Presets({ name }: { name: keyof typeof choices }) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>("auto");
  const t = useText();
  const theme = useTheme();

  const options: BloubBotProps = {
    material: flat,
    [name]: choices[name][index]!.id,
    view: name === "expression" ? view : undefined,
    theme,
    size: demoSize,
  };
  const shape = SHAPES[index];

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <Demo
        preview={
          <>
            <Avatar {...options} />

            {name === "shape" && (
              <small>
                {shape!.id} · {shape!.color}
              </small>
            )}

            {name === "expression" && (
              <small>
                {t.faceNames[EXPRESSIONS[index]!.id]} · {view}
              </small>
            )}

            {name === "state" && (
              <small>
                {t.stateNames[STATES[index]!.id]} · {STATES[index]!.duration} s
              </small>
            )}

            {name === "color" && <small>{COLORS[index]![theme]}</small>}
          </>
        }
      >
        <Toolbar>
          {choices[name].map(({ id }, i) => (
            <DemoButton key={id} aria-pressed={index === i} onClick={() => setIndex(i)}>
              {name === "color" && (
                <i
                  className="size-3.5 rounded-full inset-ring inset-ring-border"
                  style={{ background: COLORS[i]![theme] }}
                />
              )}
              {id}
            </DemoButton>
          ))}

          {name === "expression" && (
            <Toolbar className="mt-2.5 basis-full" role="group" aria-label={t.view}>
              {views.map((v) => (
                <DemoButton key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                  {v}
                </DemoButton>
              ))}
            </Toolbar>
          )}

          {name === "color" && (
            <Toolbar className="mt-2.5 basis-full">
              <ThemeSwitch />
              <span>
                {t.theme} · {t[theme]}
              </span>
            </Toolbar>
          )}
        </Toolbar>
      </Demo>

      {name === "expression" && (
        <div className="my-3 flex flex-wrap items-end justify-evenly gap-2">
          {sizes.map((size) => (
            <figure key={size} className="grid min-w-0 justify-items-center max-[44rem]:min-w-1/4">
              <Avatar {...options} size={size} paused />
              <figcaption className="text-[13px] text-muted-foreground">{size} px</figcaption>
            </figure>
          ))}
        </div>
      )}

      <ExampleCode options={options} />
    </div>
  );
}

export default localized(Presets);
