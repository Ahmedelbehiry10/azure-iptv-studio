'use strict';
/** Finishes indexing the library after the window is closed: a small windowless run of the app that
 *  shows a tray icon, stops by itself when everything is done, and makes way when the app is opened. */
const { mine } = require('./match-task.cjs');
const FLAG = '--background-index', MINUTE = 60000;

const plainArgs = argv => argv.slice(1).filter(a => a !== FLAG && !mine(a));
/** Something is left to look up now or within the next half hour. */
const hasWork = state => Boolean(state && state.total && (state.active || state.nextIn <= 30 * MINUTE));

function runBackground({ index, onState = () => {}, onDone, onBattery = () => false, every = 5000, clock = Date.now, limit = 24 * 60 * MINUTE }) {
  const began = clock();
  let timer = null, stopped = false, paused = false, mark = '', moved = began;
  async function look() {
    if (stopped) return;
    try {
      const rest = onBattery();
      if (rest !== paused) { paused = rest; index.pause(paused); }
      const state = index.state(), now = clock();
      // The search index keeps working a little longer than the scan itself.
      const next = state.checked + '|' + state.slow + '|' + state.meaning;
      if (next !== mark || paused) { mark = next; moved = now; }
      onState({ ...state, paused });
      const finished = !hasWork(state) && (!state.meaning || now - moved > 2 * MINUTE);
      if (!paused && finished || now - began > limit) { stop(); onDone(); return; }
    } catch (error) { console.error('[AZURE] Background indexing:', error.message); stop(); onDone(); return; }
    timer = setTimeout(look, every);
  }
  function stop() { stopped = true; clearTimeout(timer); }
  const ready = index.start().catch(() => {}).then(look);
  return { stop, ready };
}
module.exports = { FLAG, plainArgs, hasWork, runBackground };
