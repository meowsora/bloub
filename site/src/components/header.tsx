import { Menu } from "@base-ui/react/menu";
import { navigate } from "astro:transitions/client";
import { CheckIcon, LanguagesIcon, MoonIcon, SunIcon } from "lucide-react";

import { languages, localized, useText } from "../i18n";
import type { Locale } from "../i18n";
import { savePreference, setTheme, useTheme } from "../theme";
import { Github } from "./icons/github";
import { X } from "./icons/x";
import type { Page } from "./metadata";

const sections = ["docs", "playground"] as const;

const socialLinks = [
  {
    label: "GitHub",
    href: "https://github.com/meowsora/bloub",
    Icon: Github,
  },
  {
    label: "X",
    href: "https://x.com/meow2149",
    Icon: X,
  },
];

function LanguageMenu({ locale, alternate }: { locale: Locale; alternate: string }) {
  const t = useText();

  function select(next: Locale) {
    savePreference("bloub.language", next);
    if (next !== locale) {
      void navigate(alternate + location.search + location.hash);
    }
  }

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        openOnHover
        closeDelay={150}
        aria-label={t.language}
        className="inline-grid h-10 w-8 place-items-center rounded-lg text-muted-foreground hover:text-foreground data-popup-open:bg-accent data-popup-open:text-foreground min-[23rem]:w-8.5 sm:size-9.5"
      >
        <LanguagesIcon />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner className="z-50" align="end" sideOffset={6}>
          <Menu.Popup className="min-w-36 rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-panel outline-none">
            <Menu.RadioGroup value={locale} onValueChange={select}>
              {Object.entries(languages).map(([id, language]) => (
                <Menu.RadioItem
                  key={id}
                  value={id}
                  closeOnClick
                  className="flex cursor-pointer items-center justify-between gap-5 rounded-lg px-3 py-2 outline-none data-highlighted:bg-accent"
                >
                  {language.languageName}
                  <Menu.RadioItemIndicator>
                    <CheckIcon className="size-4" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function ThemeSwitch() {
  const t = useText();
  const dark = useTheme() === "dark";

  return (
    <button
      role="switch"
      type="button"
      className="relative mx-1.5 flex h-6 w-10.5 items-center rounded-full border border-input bg-accent p-0.5 text-muted-foreground before:absolute before:inset-x-0 before:-inset-y-2 hover:text-foreground max-[23rem]:mx-0.5 sm:mx-2"
      aria-label={t.theme}
      aria-checked={dark}
      title={dark ? t.light : t.dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <span className="grid size-4.5 place-content-center rounded-full bg-background shadow-xs transition-transform duration-200 ease-ui dark:translate-x-4.5 [&_svg]:size-3.25 [&_svg]:stroke-2">
        <SunIcon className="dark:hidden" />
        <MoonIcon className="hidden dark:block" />
      </span>
    </button>
  );
}

function SiteHeader({
  page,
  locale,
  alternate,
}: {
  page: Page;
  locale: Locale;
  alternate: string;
}) {
  const t = useText();
  const active = page === "home" || page === "404" || page === "playground" ? page : "docs";

  return (
    <header className="sticky top-0 z-30 h-(--header-height) border-b bg-background pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-full max-w-[1440px] items-center gap-2 px-2 min-[23rem]:gap-3 min-[23rem]:px-3 sm:gap-12 sm:px-[clamp(24px,3.125vw,48px)]">
        <a
          href={t.base + "/"}
          className="flex h-10 min-w-7.5 items-center justify-center gap-2 text-[19px] font-[650] tracking-[-.055em] sm:text-[22px]"
          aria-label={"Bloub · " + t.home}
        >
          <img className="dark:hidden" width="26" height="26" src="/bloub-light.png" alt="" />
          <img className="hidden dark:block" width="26" height="26" src="/bloub-dark.png" alt="" />
          <span className="max-[466px]:hidden">Bloub</span>
        </a>

        <nav
          className="flex items-center gap-2.5 whitespace-nowrap min-[23rem]:gap-4 sm:gap-6.5"
          aria-label={t.menu}
        >
          {sections.map((section) => (
            <a
              key={section}
              className="flex h-10 items-center text-[13px] font-medium leading-none tracking-[-.015em] text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground min-[23rem]:text-sm sm:text-[15px]"
              href={t.base + "/" + section + "/"}
              aria-current={active === section ? "page" : undefined}
            >
              {t[section]}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center">
          <LanguageMenu locale={locale} alternate={alternate} />
          <ThemeSwitch />
          <span className="mx-1.5 h-4.5 w-px bg-border max-[23rem]:mx-0.5 sm:mx-2" />

          {socialLinks.map(({ label, href, Icon }) => (
            <a
              key={label}
              className="inline-grid h-10 w-8 place-items-center rounded-lg min-[23rem]:w-8.5 sm:size-9.5"
              href={href}
              title={label}
              aria-label={label}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon className="size-4.5" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </header>
  );
}

const Header = localized(SiteHeader);

export { Header };
