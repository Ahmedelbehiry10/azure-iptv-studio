'use strict';
/** Starts the server in a process of its own, so that nothing it does can hold the window, the mouse or the voice. */
const path = require('node:path');
const { backendLink } = require('./backend-link.cjs');
function openBackend({ fork, protector, watchFile, onLost }) {
  const child = fork(path.join(__dirname, 'backend-child.mjs'), [], { serviceName: 'Infinity library', stdio: 'inherit' });
  let model = null, closing = false;
  const semantic = () => model ??= import('./semantic-model.mjs').then(m => m.semanticModel());
  const line = backendLink(m => child.postMessage(m), {
    keys: { available: () => protector.available(), encrypt: v => protector.encrypt(Buffer.from(v)), decrypt: v => protector.decrypt(Buffer.from(v)) },
    semantic: { encode: async (texts, first) => (await semantic()).encode(texts, first) }
  });
  child.on('message', line.receive);
  child.on('exit', code => { line.lose(Error('توقف محرك المكتبة')); if (!closing) onLost?.(code); });
  return {
    api: line.remote,
    ready: () => line.remote.open(watchFile),
    async close() {
      if (closing) return; closing = true;
      let timer; await Promise.race([line.remote.close().catch(() => {}), new Promise(ok => { timer = setTimeout(ok, 8000); })]); clearTimeout(timer);
      await (await model)?.close(); child.kill();
    }
  };
}
module.exports = { openBackend };
