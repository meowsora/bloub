import { flat } from "@meowsora/bloub-react";
import type { BloubBotProps } from "@meowsora/bloub-react";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { SliderField } from "@/components/ui/slider";
import { SwitchField } from "@/components/ui/switch";
import { minSize } from "@/constants";
import { localized, useText } from "@/i18n";
import { materials } from "@/settings";
import type { BuiltInMaterial } from "@/settings";
import { useTheme } from "@/theme";

import { Demo, DemoButton, ExampleCode, Toolbar } from "../demo";

const materialSize = 180;

function MaterialDemo() {
  const t = useText();
  const theme = useTheme();
  const [material, setMaterial] = useState<BuiltInMaterial>(flat);
  const [size, setSize] = useState(materialSize);
  const [follow, setFollow] = useState(true);

  const options: BloubBotProps = {
    shape: "ghost",
    expression: "natural",
    color: "ink",
    theme,
    size,
    material,
    follow,
  };

  return (
    <div className="my-6 min-w-0 text-sm leading-relaxed">
      <Demo
        preview={
          <div className="grid place-items-center" style={{ minHeight: materialSize }}>
            <Avatar {...options} />
          </div>
        }
      >
        <Toolbar role="group" aria-label={t.material}>
          {materials.map((item) => (
            <DemoButton
              key={item.name}
              aria-pressed={item === material}
              onClick={() => setMaterial(item)}
            >
              {item.name}
            </DemoButton>
          ))}
        </Toolbar>

        <SliderField
          label="size"
          display={size + " px"}
          min={minSize}
          max={materialSize}
          step={1}
          value={size}
          onValueChange={setSize}
        />

        <SwitchField label={t.follow} checked={follow} onCheckedChange={setFollow} />
      </Demo>

      <ExampleCode options={options} />
    </div>
  );
}

export default localized(MaterialDemo);
