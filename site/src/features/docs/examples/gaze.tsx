import { flat } from "@meowsora/bloub-react";
import type { BloubBotProps, View } from "@meowsora/bloub-react";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { SliderField } from "@/components/ui/slider";
import { SwitchField } from "@/components/ui/switch";
import { demoSize, views } from "@/constants";
import { localized, useText } from "@/i18n";
import { useTheme } from "@/theme";

import { Demo, DemoButton, ExampleCode, Toolbar } from "../demo";

const angles = ["yaw", "pitch", "roll"] as const;
const angleLimit = 30;

function GazeDemo() {
  const t = useText();
  const [view, setView] = useState<View | "custom">("auto");
  const [orientation, orient] = useState({ yaw: 12, pitch: 6, roll: 0 });
  const [follow, setFollow] = useState(true);
  const options: BloubBotProps = {
    material: flat,
    view: view === "custom" ? orientation : view,
    follow,
    theme: useTheme(),
    size: demoSize,
  };

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <Demo preview={<Avatar {...options} />}>
        <Toolbar role="group" aria-label={t.view}>
          {views.map((id) => (
            <DemoButton key={id} aria-pressed={view === id} onClick={() => setView(id)}>
              {id}
            </DemoButton>
          ))}

          <DemoButton aria-pressed={view === "custom"} onClick={() => setView("custom")}>
            {t.customView}
          </DemoButton>
        </Toolbar>

        {view === "custom" &&
          angles.map((angle) => (
            <SliderField
              key={angle}
              label={angle}
              display={orientation[angle] + "°"}
              min={-angleLimit}
              max={angleLimit}
              step={1}
              value={orientation[angle]}
              onValueChange={(value) => orient((current) => ({ ...current, [angle]: value }))}
            />
          ))}

        <SwitchField label={t.follow} checked={follow} onCheckedChange={setFollow} />
      </Demo>

      <ExampleCode options={options} />
    </div>
  );
}

export default localized(GazeDemo);
