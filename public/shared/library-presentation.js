import {progressVisual} from './azure-watch-resume.js';

export function resumeRecord(row, progress, series) {
  if (!row?.item || row.type === 'live') return null;
  const state = row.type === 'series' ? series[row.profile + ':' + row.item.id] : progress[row.key];
  if(row.type==='series' && state?.completed && state.upcoming)return state.upcoming;
  const visual = progressVisual(state);
  return visual.visible && !visual.complete && !state.completed ? state : null;
}

export function homeSelection(lists, recent, progress, series, showHero) {
  const continuing = recent.filter(row => resumeRecord(row, progress, series));
  const candidates = ['movie','series','live'].flatMap(type => (lists[type] || []).slice(0,20).map(item => ({type,item})));
  const feature = showHero ? continuing[0] || candidates.find(row => row.item.logo) || candidates[0] || null : null;
  const key = row => row.type + ':' + row.item.id;
  const lead = feature ? key(feature) : '';
  const inProgress = new Set(continuing.map(key));
  return {
    feature, continuing: continuing.filter(row => key(row) !== lead),
    history: recent.filter(row => key(row) !== lead && !inProgress.has(key(row))),
    exclude: new Set([lead,...inProgress])
  };
}

export function searchKey(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'')
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0)-0x660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0)-0x6f0)).toLocaleLowerCase().trim();
}
export function categoryWindow(categories, value, selected, limit=60) {
  const term=searchKey(value);
  const matches=term?categories.filter(row=>searchKey(row.name).includes(term)):categories;
  const rows=matches.slice(0,limit);
  const current=selected && matches.find(row=>String(row.id)===String(selected));
  if(current && !rows.includes(current))rows[rows.length-1]=current;
  return {rows,total:matches.length};
}
export function matchEpisode(episode, index, value) {
  const term = searchKey(value);
  const number = searchKey(episode.episode_num ?? episode.episode ?? index+1);
  if (/^\d+$/.test(term)) return Number(term) === Number(number);
  return !term || searchKey(episode.title || episode.name).includes(term);
}
export function nextUpState({type, next, dismissed, duration, position, finished, autoNext}) {
  if (type !== 'series' || !next || dismissed) return '';
  if (finished) return 'ended';
  const seconds = duration-position;
  return Number.isFinite(seconds) && duration>=60 && position>0 && seconds>0 && seconds<=15
    ? (autoNext?'automatic':'manual') : '';
}

