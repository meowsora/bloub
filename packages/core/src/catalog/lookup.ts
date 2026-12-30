/** Index a catalog by its own union of preset IDs. */
function createLookup<T extends { readonly id: string }>(entries: readonly T[]) {
  const index = new Map(entries.map((entry) => [entry.id, entry]));
  return (id: T["id"]) => index.get(id)!;
}

export { createLookup };
