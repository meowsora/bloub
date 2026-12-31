import type { ColorId } from "@meowsora/bloub-react";
import { useCallback, useMemo, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const themeEvent = "bloub:theme";

function useMedia(query: string, initial = false) {
  const media = useMemo(
    () => (typeof window === "undefined" ? undefined : window.matchMedia(query)),
    [query],
  );

  const listen = useCallback(
    (notify: () => void) => {
      media?.addEventListener("change", notify);
      return () => media?.removeEventListener("change", notify);
    },
    [media],
  );

  return useSyncExternalStore(
    listen,
    () => media?.matches ?? initial,
    () => initial,
  );
}

function subscribe(notify: () => void) {
  window.addEventListener(themeEvent, notify);
  return () => window.removeEventListener(themeEvent, notify);
}

function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.classList.contains("dark") ? "dark" : "light"),
    () => "light",
  );
}

function useInk(): ColorId {
  return useTheme() === "dark" ? "white" : "black";
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function setTheme(theme: Theme) {
  savePreference("bloub.theme", theme);
  applyTheme(theme);
}

function applyTheme(theme: Theme, target = document) {
  target.documentElement.classList.toggle("dark", theme === "dark");
  target.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href = "/bloub-" + theme + ".png";

  if (target === document) {
    window.dispatchEvent(new Event(themeEvent));
  }
}

function installTheme() {
  const system = matchMedia("(prefers-color-scheme: dark)");

  function sync() {
    let theme;

    try {
      theme = localStorage.getItem("bloub.theme");
    } catch {
      return;
    }

    applyTheme(theme === "dark" || (!theme && system.matches) ? "dark" : "light");
  }

  system.addEventListener("change", sync);
  window.addEventListener("storage", (event) => {
    if (event.key === "bloub.theme" || event.key === null) {
      sync();
    }
  });
  window.addEventListener("pageshow", sync);

  document.addEventListener("astro:before-swap", (event) => {
    const dark = document.documentElement.classList.contains("dark");

    applyTheme(dark ? "dark" : "light", event.newDocument);
  });
}

export { installTheme, savePreference, setTheme, useInk, useTheme, useMedia };
