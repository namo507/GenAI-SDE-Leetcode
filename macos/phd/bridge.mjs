/** The engine page's only way out: each message is answered by Engine.swift. */
export const mac = (kind, details = {}) => window.webkit.messageHandlers.mac.postMessage({ kind, ...details });

/** A parsed file of the workspace folder, or null when it is missing or damaged. */
export async function readJson(path) {
  try { return JSON.parse(await mac('read', { path })); } catch { return null; }
}

let requests = 0;
/** fetch() for the web pages the scraper reads. The Mac makes the request, without cookies or a cache. */
async function fetchFromMac(url, { headers = {}, redirect = 'follow', signal } = {}) {
  signal?.throwIfAborted();
  const id = ++requests;
  const stop = () => { void mac('cancel', { id }); };
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const page = await mac('fetch', { id, url: String(url), headers, follow: redirect === 'follow' });
    const empty = [204, 205, 304].includes(page.status);
    return new Response(empty ? null : page.text, { status: page.status, headers: page.headers });
  } catch (error) {
    signal?.throwIfAborted();
    throw new TypeError(String(error?.message ?? error));
  } finally {
    signal?.removeEventListener('abort', stop);
  }
}

/** The shared code uses the web's own names. Pages without a window also run timers late, so the Mac keeps the time. */
export function connect() {
  globalThis.fetch = fetchFromMac;
  globalThis.setTimeout = (run, ms = 0) => { void mac('sleep', { ms: Math.round(ms) }).then(run); };
}
