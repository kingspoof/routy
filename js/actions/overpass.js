/* Requests to the OpenStreetMap search servers. */

export const runningRequests = new Set();
export async function queryOverpass(url, q) {
  const c = new AbortController(),
    t = setTimeout(() => {
      c.slow = true;
      c.abort();
    }, 45000);
  runningRequests.add(c);
  try {
    const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: c.signal });
    if (!r.ok) throw Error(r.status);
    const j = JSON.parse(await r.text());
    if (/timed out/i.test(j.remark || '')) {
      c.slow = true;
      throw Error('slow');
    }
    if (!Array.isArray(j.elements) || /error/i.test(j.remark || '')) throw Error('busy');
    return j.elements;
  } catch (e) {
    e = Error(c.slow ? 'slow' : 'busy');
    throw e;
  } finally {
    clearTimeout(t);
    runningRequests.delete(c);
  }
}
