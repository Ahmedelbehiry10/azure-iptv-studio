import { normalizeSelection } from './playlist-order.js';
const MAX_PROJECTS = 60;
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
  if (!rows.length) throw new Error('اختار عناصر للقائمة قبل الحفظ');
  const name=String(input?.name || '').trim().slice(0,90);
  if (!name) throw new Error('اكتب اسم القائمة');
  const id=String(input?.id || '').slice(0,100);
  if (!id) throw new Error('القائمة تحتاج معرّفًا');
  const updatedAt=Date.now();
  const next=[{id,name,updatedAt,rows},...entries.filter(p=>p.id!==id)];
  if (next.length > MAX_PROJECTS) throw new Error(`أقصى عدد ${MAX_PROJECTS} قائمة؛ احذف قائمة قديمة أولًا`);
  return next;
}
/** A new playlist, which may still be empty. */
export function addProject(projects,{id,name,rows=[]}) {
  const clean=String(name||'').trim().slice(0,90);
  if (!clean) throw new Error('اكتب اسم القائمة');
  const kept=normalizeProjects(projects).filter(p=>p.id!==id);
  if (kept.length >= MAX_PROJECTS) throw new Error(`أقصى عدد ${MAX_PROJECTS} قائمة؛ احذف قائمة قديمة أولًا`);
  return [{id:String(id).slice(0,100),name:clean,updatedAt:Date.now(),rows:normalizeSelection(rows)},...kept];
}
/** The titles of one playlist, which keeps its place among the others. */
export function replaceRows(projects,id,rows) { return projects.map(p=>p.id===id?{...p,rows:normalizeSelection(rows),updatedAt:Date.now()}:p); }
export function renameProject(projects,id,name) {
  const clean=String(name||'').trim().slice(0,90);
  if (!clean) throw new Error('اكتب اسم القائمة');
  return projects.map(p=>p.id===id?{...p,name:clean,updatedAt:Date.now()}:p);
}
export function removeProject(projects,id) { return normalizeProjects(projects).filter(p=>p.id!==id); }
export function exportProject(project) {
  const normalized=normalizeProjects([project])[0];
  if (!normalized) throw new Error('لا توجد قائمة للحفظ');
  return JSON.stringify({application:'NOVA Playlist Studio',version:1,project:normalized},null,2);
}
export function importProject(json,id) {
  const raw=typeof json==='string'?JSON.parse(json):json;
  if (raw?.application!=='NOVA Playlist Studio'||raw.version!==1) throw new Error('الملف ده مش نسخة احتياطية لقائمة تشغيل');
  const project=normalizeProjects([raw.project])[0];
  if (!project || !project.rows.length) throw new Error('الملف فاضي أو مش سليم');
  return { ...project, id:String(id||project.id).slice(0,100), updatedAt:Date.now() };
}
