import { DEFAULT_SIZE } from "@meowsora/bloub-core/player";
import {
  ACTIONS,
  COLORS,
  SHAPES,
  STATES,
  DEFAULT_COLOR,
  DEFAULT_EXPRESSION,
  DEFAULT_SHAPE,
  DEFAULT_STATE,
} from "@meowsora/bloub-react";
import type { ComponentProps } from "react";

import { galleryExpressions } from "@/constants";
import type { languages } from "@/i18n";

import { packages, packageAnchor } from "./api";
import { docUrl } from "./chapters";

const kinds = ["values", "types"] as const;

function Exports({ t }: { t: typeof languages.en }) {
  return (
    <>
      {packages.map(({ names, sections }) => (
        <section className="mt-7" key={names[0]}>
          {names.map((name) => (
            <h3 key={name} className="max-wide:scroll-mt-14.5" id={packageAnchor(name)}>
              {name}
            </h3>
          ))}

          {kinds.map((kind) => (
            <div key={kind} className="my-3 flex flex-wrap items-center gap-1.5 text-sm">
              <strong className="basis-full font-medium">
                {kind === "types" ? t.types : t.runtime}
              </strong>

              {sections.map((section) =>
                section[kind]?.split(" ").map((symbol) => (
                  <a key={symbol} href={t.base + docUrl(section.id, section.anchor)}>
                    <code className="rounded-md bg-accent px-1.25 py-0.5 text-[.88em] hover:bg-foreground hover:text-background">
                      {symbol}
                    </code>
                  </a>
                )),
              )}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

function Table(props: ComponentProps<"table">) {
  return (
    <div className="mt-4 mb-6 overflow-auto">
      <table
        className="w-full text-left text-sm leading-relaxed [&_tr]:border-b [&_tr>*]:min-w-22 [&_tr>*]:wrap-normal [&_tr>*]:py-2.5 [&_tr>*]:pr-3 [&_tr>*]:align-top [&_th]:font-medium [&_th]:text-muted-foreground [&_td:first-child]:font-mono [&_td:first-child]:text-[13px]"
        {...props}
      />
    </div>
  );
}

function Catalog({
  name,
  t,
}: {
  name: "shapes" | "states" | "actions" | "colors" | "defaults";
  t: typeof languages.en;
}) {
  const rows = {
    shapes: () => SHAPES.map((s) => [s.id, s.color, galleryExpressions[s.id]]),
    colors: () => COLORS.map((c) => [c.id, c.light, c.dark]),
    states: () => STATES.map((s) => [s.id, s.duration + " s", s.follow ? "true" : "false"]),
    actions: () => ACTIONS.map((a) => [a.id, a.duration + " s", t.notes[a.id]]),
    defaults: () =>
      Object.entries({
        DEFAULT_SHAPE,
        DEFAULT_SIZE: DEFAULT_SIZE + " px",
        DEFAULT_COLOR,
        DEFAULT_EXPRESSION,
        DEFAULT_STATE,
      }),
  }[name]();

  const headers = {
    shapes: ["shape", "color", t.expression],
    colors: ["color", "light", "dark"],
    states: ["state", "duration", "follow"],
    actions: ["action", "duration", t.description],
    defaults: ["API", t.defaultValue],
  }[name];

  return (
    <Table>
      <thead>
        <tr>
          {headers.map((v) => (
            <th key={v}>{v}</th>
          ))}
        </tr>
      </thead>

      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((v, i) => (
              <td key={i}>
                {v.startsWith("#") && (
                  <i
                    className="mr-1.5 inline-block size-3.5 rounded-full align-middle inset-ring inset-ring-border"
                    style={{ background: v }}
                  />
                )}
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export { Exports, Catalog, Table };
