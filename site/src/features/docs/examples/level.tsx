import { flat } from "@meowsora/bloub-react";
import type { BloubBotProps } from "@meowsora/bloub-react";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { SliderField } from "@/components/ui/slider";
import { demoSize } from "@/constants";
import { localized, useText } from "@/i18n";
import { useTheme } from "@/theme";

import { Demo, DemoButton, ExampleCode, Toolbar } from "../demo";

function LevelDemo() {
  const t = useText();
  const theme = useTheme();
  const [state, setState] = useState<"speak" | "listen">("speak");
  const [level, setLevel] = useState<number>();
  const [mountKey, setMountKey] = useState(0);

  const options: BloubBotProps = {
    material: flat,
    shape: "squircle",
    theme,
    size: demoSize,
    state,
    level,
  };

  function previewVoice() {
    if (level !== undefined) {
      setLevel(undefined);
      setMountKey(mountKey + 1);
    }
  }

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <Demo preview={<Avatar key={mountKey} {...options} />}>
        <Toolbar>
          <DemoButton aria-pressed={state === "speak"} onClick={() => setState("speak")}>
            speak
          </DemoButton>
          <DemoButton aria-pressed={state === "listen"} onClick={() => setState("listen")}>
            listen
          </DemoButton>
        </Toolbar>

        <SliderField
          label="level"
          display={level === undefined ? t.auto : level.toFixed(2)}
          value={level ?? 0}
          onValueChange={setLevel}
        />

        <Toolbar>
          <DemoButton aria-pressed={level === undefined} onClick={previewVoice}>
            {t.auto}
          </DemoButton>
          <DemoButton aria-pressed={level === 0} onClick={() => setLevel(0)}>
            {t.mute}
          </DemoButton>
          <DemoButton aria-pressed={level === 1} onClick={() => setLevel(1)}>
            {t.max}
          </DemoButton>
        </Toolbar>
      </Demo>

      <ExampleCode options={options} />
    </div>
  );
}

export default localized(LevelDemo);
