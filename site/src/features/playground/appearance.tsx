import { COLORS, SHAPES, plush } from "@meowsora/bloub-react";
import { CheckIcon } from "lucide-react";
import { memo, useState } from "react";

import { Avatar } from "@/components/avatar";
import { Materials } from "@/components/materials";
import { SliderField } from "@/components/ui/slider";
import { galleryExpressions, minSize } from "@/constants";
import { useText } from "@/i18n";
import type { Settings, Update } from "@/settings";

const maxSize = 768;

const thumbnailSize = 34;

const roles = ["body", "eyes"] as const;

function isHex(value: string): value is `#${string}` {
  return /^#[\da-f]{6}$/i.test(value);
}

const ShapePicker = memo(function ShapePicker({
  shape,
  material,
  color,
  update,
}: Pick<Settings, "shape" | "material" | "color"> & { update: Update }) {
  const t = useText();

  return (
    <div
      className="-mt-2 grid grid-cols-[repeat(auto-fit,minmax(38px,1fr))] gap-1.25 wide:grid-cols-7 wide:gap-0.75"
      role="group"
      aria-label={t.shape}
    >
      {SHAPES.map((item) => (
        <button
          key={item.id}
          className="grid aspect-square min-h-10.5 place-content-center rounded-[9px] hover:bg-accent aria-pressed:bg-accent aria-pressed:-outline-offset-1 aria-pressed:outline-[1.5px] aria-pressed:outline-foreground *:pointer-events-none wide:min-h-0"
          aria-pressed={item.id === shape}
          onClick={() => update({ shape: item.id, expression: galleryExpressions[item.id] })}
          title={t.shapeNames[item.id]}
          aria-label={t.shapeNames[item.id]}
        >
          <Avatar
            shape={item.id}
            material={material}
            color={color}
            expression={galleryExpressions[item.id]}
            size={thumbnailSize}
            paused
            tiny
          />
        </button>
      ))}
    </div>
  );
});

function HexField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: `#${string}`) => void;
}) {
  const [draft, setDraft] = useState<string>();

  function apply(text: string) {
    const full = text.startsWith("#") ? text : "#" + text;

    if (isHex(full)) {
      onChange(full);
    }
  }

  return (
    <div className="control-field">
      <span>{label}</span>

      <div className="flex items-center gap-1.5">
        <input
          type="color"
          className="size-4.5 cursor-pointer overflow-hidden rounded-[5px] border bg-transparent [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
          value={value}
          aria-label={label}
          onChange={(event) => apply(event.target.value)}
        />

        <input
          aria-label={label + " HEX"}
          type="text"
          className="w-[7.4ch] font-mono text-xs text-muted-foreground"
          spellCheck={false}
          maxLength={7}
          value={draft ?? value.toUpperCase()}
          onBlur={() => setDraft(undefined)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setDraft(next);
            apply(next);
          }}
        />
      </div>
    </div>
  );
}

function ColorPicker({ color, update }: Pick<Settings, "color"> & { update: Update }) {
  const t = useText();
  const preset = COLORS.find((c) => c.id === color);
  const { body, eyes } = typeof color === "string" ? preset! : color;

  return (
    <div>
      <div className="control-field">
        <span>{t.color}</span>
        <small className="control-note">{preset ? t.colors[preset.id] : t.customColor}</small>
      </div>

      <div
        className="my-1.5 flex justify-between @max-[264px]:grid @max-[264px]:grid-cols-6"
        role="group"
        aria-label={t.color}
      >
        {COLORS.map((c) => (
          <button
            key={c.id}
            className="group grid h-10 flex-1 place-items-center wide:h-7"
            aria-pressed={c === preset}
            title={t.colors[c.id]}
            aria-label={t.colors[c.id]}
            onClick={() => update({ color: c.id })}
          >
            <span
              className="grid size-5 place-content-center rounded-full inset-ring inset-ring-border transition-transform group-hover:scale-110 group-aria-pressed:outline group-aria-pressed:outline-offset-2 group-aria-pressed:outline-foreground wide:size-4.5"
              style={{ background: c.body, color: c.eyes }}
            >
              {c === preset && <CheckIcon className="size-3 stroke-3" />}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-1.5">
        {roles.map((role) => (
          <HexField
            key={role}
            label={t[role]}
            value={{ body, eyes }[role]}
            onChange={(value) => update({ color: { body, eyes, [role]: value } })}
          />
        ))}
      </div>
    </div>
  );
}

function Appearance({ settings, update }: { settings: Settings; update: Update }) {
  const t = useText();
  const { shape, color, material, size, paused } = settings;

  return (
    <section>
      <div className="control-field">
        <span>{t.shape}</span>
        <small className="control-note">{t.shapeNames[shape]}</small>
      </div>
      <ShapePicker {...{ shape, material, color, update }} />

      <ColorPicker color={color} update={update} />

      <div>
        <div className="control-field">
          <span>{t.material}</span>
          {material === plush && !paused && <small className="control-note">{t.brushTip}</small>}
        </div>
        <Materials value={material} onChange={(next) => update({ material: next })} />
      </div>

      <SliderField
        label={t.size}
        display={size + " px"}
        min={minSize}
        max={maxSize}
        step={1}
        value={size}
        onValueChange={(value) => update({ size: value })}
      />
    </section>
  );
}

export { Appearance };
