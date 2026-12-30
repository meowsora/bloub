import { languages } from "@/i18n";

import { packages, packageAnchor } from "./api";
import { chapters, docUrl, groups } from "./chapters";
import type { Chapter } from "./chapters";

const articles = import.meta.glob<string>("../../i18n/*/*.mdx", {
  query: "?raw",
  import: "default",
  eager: true,
});

const translations = Object.values(languages);
const sections = new Set(packages.flatMap((entry) => entry.sections));

function presets(
  key: "materialNames" | "shapeNames" | "faceNames" | "colors" | "stateNames" | "actionNames",
) {
  return [...Object.keys(languages.en[key]), ...translations.flatMap((t) => Object.values(t[key]))];
}

const aliases: Partial<Record<Chapter, string[]>> = {
  component: ["React", "Solid", "Vue", "Svelte"],
  player: ["Vanilla"],
  props: ["props"],
  options: ["options"],
  controls: ["playback"],
  level: ["level"],
  render: ["WebGL", "onRenderStatus"],
  materials: ["material", ...presets("materialNames")],
  shapes: presets("shapeNames"),
  expressions: presets("faceNames"),
  colors: presets("colors"),
  states: ["state", ...presets("stateNames")],
  actions: ["play", "action", ...presets("actionNames")],
  frame: ["sample"],
};

const anchors: Partial<Record<Chapter, Record<string, string[]>>> = {
  start: {
    installation: ["install", "installation", "React", "Vanilla", "Vue", "Svelte", "Solid"],
  },
  gaze: { follow: ["follow", ...translations.flatMap((t) => [t.follow, t.pointerTracking])] },
  materials: { brushing: ["brush", ...translations.map((t) => t.brush)] },
  options: {
    appearance: ["size"],
    playback: ["paused"],
    "frame-limit": ["maxFps", "fps"],
    callbacks: ["callbacks"],
  },
  props: {
    bindings: ["class", "className", "style", "ref", "useRef", "useTemplateRef", "bind:this"],
    canvas: ["canvas", "handle.canvas"],
  },
  motion: {
    behaviors: ["poster", "state.poster"],
    gestures: ["posterFor", "action.posterFor", "durationFor", "action.durationFor"],
  },
  "define-material": {
    errors: ["onMaterialError"],
    create: ["onDispose"],
    draw: ["draw"],
    cleanup: ["release", "dispose"],
  },
  exports: Object.fromEntries(
    packages
      .flatMap((entry) => entry.names)
      .map((name) => [packageAnchor(name), [name, name.slice(name.indexOf("/") + 1)]]),
  ),
};

function indexChapter(id: Chapter, groupTitles: string[]) {
  const targets = new Map<string, string | undefined>();

  function add(terms: string[], anchor?: string) {
    for (const term of terms) {
      targets.set(term.toLowerCase(), anchor);
    }
  }

  add(groupTitles);
  add(aliases[id] ?? []);
  for (const section of sections) {
    if (section.id === id) {
      add(section.values?.split(" ") ?? [], section.anchor);
      add(section.types?.split(" ") ?? [], section.anchor);
    }
  }

  for (const [anchor, terms] of Object.entries(anchors[id] ?? {})) {
    add(terms, anchor);
  }

  const titles = translations.map((t) => t.chapter[id].toLowerCase());
  const text = Object.entries(languages).map(([locale, t]) => {
    const article = articles[`../../i18n/${locale}/${id}.mdx`]!;
    const notes = id === "actions" ? Object.values(t.notes).join(" ") : "";

    if (locale === "en" && (id === "player" || id === "engine")) {
      const owner = id === "player" ? "avatar." : "engine.";
      for (const [, method, anchor] of article.matchAll(/^## ([a-z]\w*) \[#(\w+)\]/gm)) {
        add([owner + method, method!], anchor);
      }
    }

    return article.replace(/^import .*|^<.*>$/gm, "") + notes;
  });

  return { targets, titles, keywords: [...targets.keys()], text: text.join(" ").toLowerCase() };
}

const index = new Map<Chapter, ReturnType<typeof indexChapter>>();

for (const [group, items] of Object.entries(groups)) {
  const groupTitles = translations.map((t) => t[group as keyof typeof groups]);
  for (const id of items) {
    index.set(id, indexChapter(id, groupTitles));
  }
}

function normalize(query: string) {
  return query.trim().toLowerCase().replace(/\(\)$/, "");
}

function searchUrl(id: Chapter, query: string) {
  return docUrl(id, index.get(id)?.targets.get(normalize(query)));
}

function matchChapters(query: string) {
  const term = normalize(query);

  if (!term) {
    return chapters;
  }

  const exact: Chapter[] = [];
  const title: Chapter[] = [];
  const partial: Chapter[] = [];
  const full: Chapter[] = [];

  for (const [id, entry] of index) {
    if (entry.targets.has(term) || entry.titles.includes(term)) {
      exact.push(id);
    } else if (entry.titles.some((name) => name.includes(term))) {
      title.push(id);
    } else if (entry.keywords.some((word) => word.includes(term))) {
      partial.push(id);
    } else if (entry.text.includes(term)) {
      full.push(id);
    }
  }

  return [...exact, ...title, ...partial, ...full];
}

export { matchChapters, searchUrl };
