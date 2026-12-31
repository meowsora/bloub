import type { AvatarHandle } from "@meowsora/bloub-react";
import { ArrowUpRightIcon, PlusIcon, ShuffleIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Avatar } from "@/components/avatar";
import { avatarExamples } from "@/components/avatar-code";
import { Code } from "@/components/code";
import { Materials } from "@/components/materials";
import { previewSize } from "@/constants";
import { localized, useText } from "@/i18n";
import { defaultPreset, shuffled, supportsFollow } from "@/settings";
import type { Preset } from "@/settings";
import { useInk, useMedia } from "@/theme";

const mobileQuery = "(max-width: 639px)";

const mobileSize = 240;

function Home() {
  const t = useText();
  const color = useInk();
  const small = useMedia(mobileQuery);

  const bot = useRef<AvatarHandle>(null);
  const [settings, update] = useState<Preset>({ ...defaultPreset, shape: "ghost" });

  const { material, state } = settings;
  const size = small ? mobileSize : previewSize;
  const options = { ...settings, color, size, follow: supportsFollow(state) };

  return (
    <main className="mx-3 mb-10 max-w-[1080px] border-x border-foreground/12 pt-10 md:mx-auto md:w-11/12 min-[88rem]:pt-20 2xl:pt-28">
      <section className="animate-in fade-in slide-in-from-bottom-1 duration-300 ease-ui [--gutter:16px] [--toolbar:48px] md:[--toolbar:52px] lg:[--gutter:24px]">
        <div className="mb-8 px-4 text-center md:mb-9 2xl:mb-12">
          <h1 className="text-3xl leading-[1.12] tracking-[-.045em] text-balance sm:text-4xl lg:text-5xl xl:text-[52px] 2xl:text-[56px]">
            {t.title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed tracking-[-.015em] text-balance text-muted-foreground sm:text-base lg:text-lg">
            {t.purpose}
          </p>
        </div>

        <div className="relative grid grid-cols-1 border-y border-transparent md:grid-cols-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-3 -inset-y-px border-y border-foreground/12 mask-x-from-94% mask-x-to-100% md:-inset-x-[2.8vw]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-10 text-foreground/50 *:absolute *:size-[15px] *:stroke-[1.5]"
          >
            <PlusIcon className="top-0 left-0" />
            <PlusIcon className="top-0 right-0" />
            <PlusIcon className="bottom-0 left-0" />
            <PlusIcon className="right-0 bottom-0" />
          </div>

          <div className="flex min-w-0 flex-col md:border-r md:border-foreground/12">
            <div className="flex h-(--toolbar) items-center justify-between border-b border-foreground/12 px-(--gutter)">
              <Materials
                tabs
                value={material}
                onChange={(value) => update({ ...settings, material: value })}
              />

              <button
                className="-mr-2 grid size-9 place-items-center text-muted-foreground hover:text-foreground"
                aria-label={t.shuffle}
                title={t.shuffle}
                onClick={() => update(shuffled(settings))}
              >
                <ShuffleIcon />
              </button>
            </div>

            <div className="grid grow place-items-center py-5 bg-[radial-gradient(circle,var(--line)_1px,transparent_1.1px)] bg-size-[18px_18px] bg-center">
              <button
                className="grid max-w-full grid-cols-1 rounded-full -outline-offset-4 max-sm:*:size-full! sm:size-auto!"
                style={{ width: mobileSize, height: mobileSize }}
                onClick={() => bot.current?.play("wink")}
                aria-label={t.gesture}
              >
                <Avatar {...options} ref={bot} />
              </button>
            </div>
          </div>

          <Code layout="hero" {...avatarExamples(options)} />

          <div className="col-span-full grid h-(--toolbar) grid-cols-2 divide-x divide-foreground/12 border-t border-foreground/12 text-[13px] font-medium *:flex *:items-center *:justify-center *:gap-2 *:hover:bg-muted md:text-sm">
            <a className="group" href={t.base + "/playground/"}>
              {t.try}
              <ArrowUpRightIcon className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>

            <a className="group" href={t.base + "/docs/start/"}>
              {t.guide}
              <ArrowUpRightIcon className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

export default localized(Home);
