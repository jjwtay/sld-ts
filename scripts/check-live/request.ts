const TIMEOUT_MS = 30_000;

/** How many requests a server gets at the same time. More of them make some servers close the connection. */
const MOST_AT_ONCE = 4;

/** Does `work` for all of `items`, a few at a time. */
export async function eachInTurn<T>(
  items: readonly T[],
  work: (item: T) => Promise<void>,
): Promise<void> {
  const waiting = items.values();
  const workers = Array.from({ length: MOST_AT_ONCE }, async () => {
    for (const item of waiting) {
      await work(item);
    }
  });
  await Promise.all(workers);
}

/** What `server` answers to a request with `parameters`. */
export async function ask(
  server: string,
  parameters: Readonly<Record<string, string>>,
): Promise<Buffer> {
  const request = () =>
    fetch(`${server}?${new URLSearchParams(parameters)}`, {
      headers: { "user-agent": "sld-check" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  // Some servers close a connection at times, which is a `TypeError`. An answer is never asked for again.
  const response = await request().catch((error: unknown) => {
    if (error instanceof TypeError) {
      return request();
    }
    throw error;
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}
