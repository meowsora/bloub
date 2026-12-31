const groups = {
  basics: ["intro", "start"],
  integration: ["component", "player", "options", "props", "controls", "render"],
  appearance: ["shapes", "colors", "materials", "expressions", "gaze"],
  animation: ["states", "level", "actions", "compose"],
  customization: [
    "custom",
    "define-shape",
    "define-expression",
    "define-state",
    "define-action",
    "define-material",
  ],
  core: ["engine", "expression-at", "geometry", "motion", "frame"],
  reference: ["exports"],
} as const;

const chapters = Object.values(groups).flat();

type Chapter = (typeof chapters)[number];

function docUrl(id: Chapter, anchor?: string) {
  const path = id === "intro" ? "/docs/" : "/docs/" + id + "/";
  return anchor ? path + "#" + anchor : path;
}

function chapterPaths() {
  return chapters.map((id) => ({
    params: { slug: id === "intro" ? undefined : id },
    props: { id },
  }));
}

export { groups, chapters, docUrl, chapterPaths };
export type { Chapter };
