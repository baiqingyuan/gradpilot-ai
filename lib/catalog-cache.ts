/** Public catalog snapshot only. The version must change whenever the assembled bytes change. */
const CATALOG_URL = '/data/universities.json.gz?v=136ac04d06ad9a46';
const CACHE_NAME = 'gradpilot-public-catalog-v1';
let loaded: unknown[] | null = null;
let pending: Promise<unknown[]> | null = null;

async function parseCatalog(response: Response): Promise<unknown[]> {
  if (!response.ok) throw new Error('catalog download failed');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let value: unknown;
  if (bytes[0] === 31 && bytes[1] === 139) {
    if (typeof DecompressionStream === 'undefined') throw new Error('browser unsupported');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    value = await new Response(stream).json();
  } else {
    value = JSON.parse(new TextDecoder().decode(bytes));
  }
  if (!Array.isArray(value)) throw new Error('invalid catalog');
  return value;
}

async function downloadCatalog(): Promise<unknown[]> {
  // Storage can be unavailable in private browsing or on older devices.
  let cache: Cache | undefined;
  try { if ('caches' in window) cache = await caches.open(CACHE_NAME); } catch { /* network fallback */ }
  if (cache) {
    try {
      const cached = await cache.match(CATALOG_URL);
      if (cached) {
        try { return await parseCatalog(cached); }
        catch { await cache.delete(CATALOG_URL); }
      }
    } catch { /* network fallback */ }
  }
  const response = await fetch(CATALOG_URL);
  const copy = response.clone();
  const data = await parseCatalog(response);
  if (cache) {
    try { await cache.put(CATALOG_URL, copy); } catch { /* storage is optional */ }
  }
  return data;
}

export function loadCatalog(): Promise<unknown[]> {
  if (loaded) return Promise.resolve(loaded);
  if (!pending) pending = downloadCatalog().then(data => { loaded = data; return data; }).finally(() => { pending = null; });
  return pending;
}
