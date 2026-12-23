'use strict';
/** Calls between the window's process and the one that does the work. Functions and stop signals in the arguments keep working. */
function backendLink(send, api = {}) {
  let serial = 0, lost = null;
  const asked = new Map(), kept = new Map(), running = new Map();
  const failure = e => ({ message: String(e?.message || e), name: e?.name, code: e?.code, reason: e?.reason, status: e?.status });
  const revive = e => Object.assign(Error(e.message), Object.fromEntries(Object.entries(e).filter(([k, v]) => k !== 'message' && v !== undefined)));
  const plain = v => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
  function pack(value, id, deep = true) {
    if (typeof value === 'function') { const fn = id + ':' + ++serial; kept.set(fn, value); return { $fn: fn }; }
    if (value instanceof AbortSignal) { if (value.aborted) queueMicrotask(() => send({ stop: id })); else value.addEventListener('abort', () => { if (asked.has(id)) send({ stop: id }); }, { once: true }); return { $signal: true }; }
    return deep && plain(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v, id, false)])) : value;
  }
  function unpack(value, id, deep = true) {
    if (!value || typeof value !== 'object') return value;
    if (value.$fn) return (...args) => call(null, args, value.$fn);
    if (value.$signal) { if (!running.has(id)) running.set(id, new AbortController()); return running.get(id).signal; }
    return deep && plain(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unpack(v, id, false)])) : value;
  }
  function call(path, args, fn) {
    if (lost) return Promise.reject(lost);
    const id = ++serial;
    return new Promise((resolve, reject) => {
      asked.set(id, { resolve, reject });
      try { send({ call: id, path, fn, args: args.map(a => pack(a, id)) }); } catch (error) { asked.delete(id); reject(error); }
    }).finally(() => { for (const key of kept.keys()) if (key.startsWith(id + ':')) kept.delete(key); });
  }
  async function receive(m) {
    if (m.stop) { running.get(m.stop)?.abort(); return; }
    if (m.done) { const a = asked.get(m.done); asked.delete(m.done); if (m.error) a?.reject(revive(m.error)); else a?.resolve(m.value); return; }
    if (!m.call) return;
    try {
      let owner = null, target = m.fn ? kept.get(m.fn) : api;
      for (const name of m.path || []) { if (!target || !Object.hasOwn(target, name)) throw Error('Unknown call ' + m.path.join('.')); owner = target; target = target[name]; }
      if (typeof target !== 'function') throw Error('Unknown call');
      const value = await target.apply(owner, m.args.map(a => unpack(a, m.call)));
      send({ done: m.call, value });
    } catch (error) { try { send({ done: m.call, error: failure(error) }); } catch { /* the other side is gone */ } }
    finally { running.delete(m.call); }
  }
  const remote = (path = []) => new Proxy(function () {}, { get: (_t, k) => typeof k !== 'string' || k === 'then' ? undefined : remote([...path, k]), apply: (_t, _s, args) => call(path, args) });
  return { remote: remote(), receive, lose(error) { lost = error; for (const a of asked.values()) a.reject(error); asked.clear(); } };
}
module.exports = { backendLink };
