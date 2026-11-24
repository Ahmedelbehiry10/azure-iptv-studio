import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,access,stat,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {driveLibrary} from '../desktop/drive-library.mjs';
import {createOfflineLibrary} from '../desktop/offline-library.mjs';
test('Drive uses read-only OAuth, pages folders by ID and saves verified videos for playback after disconnect',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'azure59-drive-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const token={access_token:'fixture',refresh_token:'example',expiry:'2099-01-01T00:00:00Z'};
  const content='bytes for offline',id='requested-video';let opened=false;
  const run=async(_exe,args,{onLink})=>{assert.ok(args.includes('drive.readonly'));assert.ok(args.includes('config_auth_no_browser'));await onLink('http://127.0.0.1:53682/auth?state=fixture');await writeFile(args.at(-1),'[azureMedia]\ntype = drive\nscope = drive.readonly\ntoken = '+JSON.stringify(token)+'\n');};
  const fetchImpl=async(url,{headers})=>{assert.equal(headers.Authorization,'Bearer fixture');const u=new URL(url);
    if(u.searchParams.has('q')){assert.equal(u.searchParams.get('q'),"'root' in parents and trashed = false");return Response.json({files:[{id:'a',name:'Folder',mimeType:'application/vnd.google-apps.folder'},{id,name:'Clip.mp4',size:String(content.length),mimeType:'video/mp4'}],nextPageToken:'next_page'});}
    assert.ok(u.pathname.endsWith('/'+id));return u.searchParams.get('alt')==='media'?new Response(content):Response.json({id,name:'Clip.mp4',size:content.length,mimeType:'video/mp4'});
  };
  const drive=driveLibrary(dir,{run,fetchImpl});const lib=createOfflineLibrary(dir);
  assert.equal(await drive.connected(),false);await drive.connect(()=>{opened=true;});assert.ok(opened);assert.ok(await drive.connected());
  const result=await drive.list();assert.equal(result.next,'next_page');assert.equal(result.rows[0].folder,true);assert.equal(result.rows[1].id,id);
  const saved=await drive.save(id,lib);await drive.disconnect();assert.equal(await drive.connected(),false);
  const rows=await createOfflineLibrary(dir).list();assert.equal(rows[0].id,saved);assert.ok(rows[0].available);
  assert.equal(await readFile(join(dir,'offline-media',saved+'.mp4'),'utf8'),content);
  await lib.manage({action:'remove',id:saved});await assert.rejects(access(join(dir,'offline-media',saved+'.mp4')));
});
test('Offline folders, names and classifications survive a scan and restart, removal preserves originals',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure59-offline-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const video=join(dir,'Family.mp4');await writeFile(video,'fixture');let lib=createOfflineLibrary(dir);await lib.addFolder(dir);
 const row=(await lib.list())[0],folder=await lib.manage({action:'folder',name:'عائلتي'});
 await lib.manage({action:'organize',id:row.id,name:'عيد ميلاد',folder,kind:'personal'});await lib.refresh();lib=createOfflineLibrary(dir);
 const [record]=await lib.list();assert.deepEqual([record.name,record.folder,record.kind],['عيد ميلاد',folder,'personal']);
 await lib.manage({action:'remove',id:row.id});await lib.refresh();assert.equal((await lib.list()).length,0);assert.equal((await stat(video)).isFile(),true);
 await lib.addFiles([video]);assert.equal((await lib.list()).length,1);
 await assert.rejects(lib.importDrive({id:'broken',name:'bad.mp4',size:80},tmp=>writeFile(tmp,'x')));assert.equal((await lib.list()).length,1);
 assert.equal((await readdir(join(dir,'offline-media'))).length,0);
});
