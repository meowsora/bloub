/** Messages already logged across all avatar instances. */
const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) {
    return;
  }
  warned.add(message);
  console.warn(`[Bloub] ${message}`);
}

export { warnOnce };
