/** Messages already logged across all avatar instances. */
const loggedMessages = new Set<string>();

function warnOnce(message: string) {
  if (loggedMessages.has(message)) {
    return;
  }
  loggedMessages.add(message);
  console.warn(`[Bloub] ${message}`);
}

export { warnOnce };
