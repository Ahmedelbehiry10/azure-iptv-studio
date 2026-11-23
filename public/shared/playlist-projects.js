import { normalizeSelection } from './playlist-order.js';
const MAX_PROJECTS = 12;
export const PLAYLIST_PROJECTS_KEY = 'nova.playlist.projects.v1';
export function normalizeProjects(input) {
  const rows = Array.isArray(input) ? input : (input?.projects || []);
  if (!Array.isArray(rows)) return [];
  const seen = new Set(); const result = [];
  for (const p of rows.slice(0, MAX_PROJECTS)) {
    if (!p || typeof p !== 'object') continue;
    const id=String(p.id || '').slice(0,100);
    const name=String(p.name || '').trim().slice(0,90);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, name, updatedAt:Number.isFinite(p.updatedAt)?p.updatedAt:Date.now(), rows:normalizeSelection(p.rows) });
  }
  return result;
}
export function upsertProject(projects, input) {
  const entries=normalizeProjects(projects);
  const rows=normalizeSelection(input?.rows);
  if (!rows.length) throw new Error('اختار عناصر للبلايليست قبل الحفظ');
  const name=String(input?.name || '').trim().slice(0,90);
  if (!name) throw new Error('اكتب اسمًا للمشروع');
  const id=String(input?.id || '').slice(0,100);
  if (!id) throw new Error('المشروع يحتاج معرّفًا');
  const updatedAt=Date.now();
  const next=[{id,name,updatedAt,rows},...entries.filter(p=>p.id!==id)];
  if (next.length > MAX_PROJECTS) throw new Error(`يمكن حفظ ${MAX_PROJECTS} مشروعًا؛ احذف مشروعًا قديمًا أولًا`);
  return next;
}
export function removeProject(projects,id) { return normalizeProjects(projects).filter(p=>p.id!==id); }
export function exportProject(project) {
  const normalized=normalizeProjects([project])[0];
  if (!normalized) throw new Error('لا يوجد مشروع للتصدير');
  return JSON.stringify({application:'NOVA Playlist Studio',version:1,project:normalized},null,2);
}
export function importProject(json,id) {
  const raw=typeof json==='string'?JSON.parse(json):json;
  if (raw?.application!=='NOVA Playlist Studio'||raw.version!==1) throw new Error('صيغة ملف مشروع البلايليست غير مدعومة');
  const project=normalizeProjects([raw.project])[0];
  if (!project || !project.rows.length) throw new Error('المشروع فارغ أو غير صالح');
  return { ...project, id:String(id||project.id).slice(0,100), updatedAt:Date.now() };
}
