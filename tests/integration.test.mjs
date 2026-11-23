import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const providerPort = 4188;
const playerPort = 4189;
const provider = `http://127.0.0.1:${providerPort}`;
const appUrl = `http://127.0.0.1:${playerPort}`;
const mock = http.createServer((req,res) => {
  const u = new URL(req.url, provider);
  if (u.pathname === '/playlist.m3u') {
    res.writeHead(200, { 'Content-Type': 'audio/x-mpegurl' });
    res.end(`#EXTM3U\n#EXTINF:-1 tvg-logo="https://example.org/image.png" group-title="News",Channel A\n${provider}/live/demo/abc/100.m3u8\n#EXTINF:-1 group-title="Cinema",Movie B\n${provider}/movie/demo/abc/200.mp4\n`);
    return;
  }
  if (u.pathname === '/player_api.php') {
    const action = u.searchParams.get('action');
    const data = {
      get_live_categories: [{ category_id: 5, category_name: 'News' }],
      get_live_streams: [{ stream_id: 100, name: 'Channel A', category_id: 5, stream_icon: 'https://example.org/ch.png' }],
      get_vod_categories: [{ category_id: 6, category_name: 'Cinema' }],
      get_vod_streams: u.searchParams.get('username') === 'order' ? [{ stream_id: 200, name: 'Movie B', category_id: 6, container_extension: 'mp4' },{ stream_id: 201, name: 'Movie A', category_id: 6, container_extension: 'mp4' },{ stream_id: 202, name: 'Movie C', category_id: 6, container_extension: 'mp4' }] : [{ stream_id: 200, name: 'Movie B', category_id: 6, container_extension: 'mp4' }],
      get_series_categories: [{ category_id: 7, category_name: 'Drama' }],
      get_series: u.searchParams.has('category_id') ? [{ series_id: 300, name: 'Series C', category_id: 7 }] : [],
      get_vod_info: { info: { plot: 'A movie' }, movie_data: { stream_id: 200, container_extension: 'mp4' } },
      get_series_info: { episodes: { 1: [{ id: 400, episode_num: 1, title: 'Episode One', container_extension: 'mp4' }] } },
      get_short_epg: { epg_listings: [{ title: 'TmV3cw==' }] }
    };
    if (action in data) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data[action])); return; }
    res.writeHead(404); res.end(); return;
  }
  if (u.pathname === '/live/demo/abc/100.m3u8') {
    res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
    res.end('#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:2.0,\nsegment01.ts\n#EXT-X-KEY:METHOD=AES-128,URI="secret.key"\n'); return;
  }
  if (u.pathname === '/live/demo/abc/segment01.ts') {
    res.writeHead(200, { 'Content-Type': 'video/mp2t' }); res.end('segment-data'); return;
  }
  if (u.pathname === '/live/demo/abc/secret.key') {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); res.end('0123456789ABCDEF'); return;
  }
  if (u.pathname.startsWith('/movie/') || u.pathname.startsWith('/series/')) {
    res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-4/5', 'Accept-Ranges': 'bytes' }); res.end('video'); return;
  }
  res.writeHead(404); res.end();
});
async function call(endpoint, cookie, options = {}) { return fetch(appUrl+endpoint, { ...options, headers: { Cookie: cookie, ...options.headers } }); }

await test('NOVA IPTV local end-to-end profiles/catalog/playback', async () => {
  await new Promise(resolve => mock.listen(providerPort, '127.0.0.1', resolve));
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'nova-test-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, PORT: String(playerPort), NOVA_DATA_DIR: dataDir }, stdio: 'pipe'
  });
  try {
    let ok = false;
    for (let i = 0; i < 100; i++) {
      try { const res = await fetch(appUrl+'/'); if (res.ok) { ok = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(ok, 'app started');
    const homepage = await fetch(appUrl+'/');
    assert.match(await homepage.text(), /Azure IPTV Studio/);
    const cookie = homepage.headers.get('set-cookie').split(';')[0];
    const denied = await fetch(appUrl+'/api/profiles');
    assert.equal(denied.status, 403, 'cookie protected');
    let r = await call('/api/profiles', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Test Xtream', kind: 'xtream', url: provider, username: 'demo', password: 'abc' }) });
    assert.equal(r.status, 201);
    const xtream = await r.json();
    assert.equal(xtream.password, undefined);
    assert.equal(xtream.username, undefined);
    const q = `profile=${encodeURIComponent(xtream.id)}`;
    r = await call(`/api/categories?${q}&type=live`, cookie);
    assert.deepEqual(await r.json(), [{ id: '5', name: 'News' }]);
    r = await call(`/api/catalog?${q}&type=live`, cookie);
    const channels = await r.json();
    assert.equal(channels[0].id, '100');
    // NOVA 4.4: paged, indexed catalog preserves provider order without streaming
    // the entire library to the renderer. These requests are cookie protected.
    r=await call(`/api/catalog/page?${q}&type=live&limit=1&offset=0`,cookie);
    const firstPage=await r.json();
    assert.equal(r.status,200);
    assert.equal(firstPage.indexed,true);
    assert.equal(firstPage.total,1);
    assert.deepEqual(firstPage.items.map(x=>x.id),['100']);
    assert.doesNotMatch(JSON.stringify(firstPage), /"username"|"password"/);
    r=await call(`/api/catalog/page?${q}&type=live&q=does-not-exist&limit=30`,cookie);
    assert.equal((await r.json()).total,0);
    r=await call(`/api/catalog/page?${q}&type=live&refresh=1`,cookie);
    assert.equal((await r.json()).total,1);

    // Batch EPG respects channel ordering, validates bounds, and never returns credentials.
    r = await call('/api/epg/batch', cookie, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ profile: xtream.id, ids: ['100','101'] }) });
    assert.equal(r.status,200);
    const epgBatch = await r.json();
    assert.equal(epgBatch.supported,true);
    assert.deepEqual(epgBatch.channels.map(x=>x.id),['100','101']);
    assert.deepEqual(epgBatch.channels[0].listings[0],{title:'TmV3cw=='});
    assert.doesNotMatch(JSON.stringify(epgBatch),/password|demo\/abc/);
    r = await call('/api/epg/batch', cookie, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ profile: xtream.id, ids: ['100','oops'] }) });
    assert.equal(r.status,400,'must reject malformed channel identifiers');
    r = await call('/api/epg/batch', cookie, { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ profile: xtream.id, ids: Array(31).fill('100') }) });
    assert.equal(r.status,400,'must cap provider load');

    r = await call(`/api/catalog?${q}&type=movie`, cookie);
    assert.equal((await r.json())[0].id, '200');
    r = await call(`/api/catalog?${q}&type=series`, cookie);
    assert.equal((await r.json())[0].id, '300', 'category fallback');
    r = await call(`/api/info?${q}&type=series&id=300`, cookie);
    assert.equal((await r.json()).episodes['1'][0].id, 400);
    r = await call(`/api/play?${q}&type=live&id=100&ext=m3u8`, cookie);
    const manifest = await r.text();
    assert.match(manifest, /\/api\/proxy\?profile=/);
    assert.match(manifest, /#EXT-X-KEY:METHOD=AES-128,URI="\/api\/proxy/);
    const segPath = manifest.split('\n').find(line => line.startsWith('/api/proxy'));
    r = await call(segPath, cookie);
    assert.equal(await r.text(), 'segment-data');
    r = await call(`/api/play?${q}&type=movie&id=200&ext=mp4&download=1`, cookie, { headers: { Range: 'bytes=0-4' } });
    assert.equal(r.status, 206);
    assert.match(r.headers.get('content-disposition'), /attachment/);
    assert.equal(await r.text(), 'video');
    r = await call('/api/profiles', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Test M3U', kind: 'm3u', url: provider+'/playlist.m3u' }) });
    const m3u = await r.json();
    r = await call(`/api/catalog?profile=${m3u.id}&type=live`, cookie);
    const m3uChannels = await r.json();
    assert.equal(m3uChannels.length, 1);
    assert.equal(m3uChannels[0].name, 'Channel A');
    r = await call(`/api/play?profile=${m3u.id}&type=live&id=${m3uChannels[0].id}`, cookie);
    assert.match(await r.text(), /\/api\/proxy\?profile=/);
    // External MPV playback grants are scoped to a stream, never a general session cookie.
    r = await call('/api/external-link', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: xtream.id, type: 'live', id: '100', ext: 'm3u8' }) });
    assert.equal(r.status, 200);
    const externalLink = (await r.json()).url;
    assert.match(externalLink, /^http:\/\/127\.0\.0\.1:\d+\/api\/external\/[a-f0-9]{48}$/);
    r = await fetch(externalLink);
    const externalManifest = await r.text();
    assert.equal(r.status, 200);
    assert.match(externalManifest, /\/api\/external-proxy\//);
    assert.doesNotMatch(externalManifest, /\/api\/proxy\?profile=/);
    const externalSegment = externalManifest.split('\n').find(line => line.startsWith('/api/external-proxy/'));
    r = await fetch(appUrl + externalSegment);
    assert.equal(await r.text(), 'segment-data');
    const encryptedKey = externalManifest.match(/URI="([^"]+)"/)[1];
    r = await fetch(appUrl + encryptedKey);
    assert.equal(await r.text(), '0123456789ABCDEF');
    r = await fetch(appUrl + '/api/external/' + 'f'.repeat(48));
    assert.equal(r.status, 410);
    r = await fetch(externalLink + '?x=1');
    assert.equal(r.status, 200); // playback route ignores harmless query string
    r = await call('/api/external-link', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: xtream.id, type: 'movie', id: '200', ext: 'mp4' }) });
    const movieLink = (await r.json()).url;
    r = await fetch(movieLink, { headers: { Range: 'bytes=0-4' } });
    assert.equal(r.status, 206);
    assert.equal(await r.text(), 'video');
    // An IDM/browser download URL does not need the session cookie, but expires and is unguessable.
    r = await call('/api/download-link', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: xtream.id, type: 'movie', id: '200', ext: 'mp4', name: 'Movie B' }) });
    assert.equal(r.status, 200);
    const grant = await r.json();
    assert.match(grant.url, /^http:\/\/127\.0\.0\.1:\d+\/api\/download\/[a-f0-9]{48}$/);
    let downloadResponse = await fetch(grant.url, { headers: { Range: 'bytes=0-4' } });
    assert.equal(downloadResponse.status, 206);
    assert.match(downloadResponse.headers.get('content-disposition'), /attachment/);
    assert.equal(await downloadResponse.text(), 'video');
    r = await fetch(appUrl + '/api/download/' + 'f'.repeat(48));
    assert.equal(r.status, 410);
    r = await call('/api/download-link', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: xtream.id, type: 'movie', id: '200', ext: 'm3u8' }) });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).format, 'hls');
    r = await call('/api/download-batch', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: xtream.id, seriesId: '300', name: 'Series C', season: '1' }) });
    assert.equal(r.status, 200);
    const batch = await r.json();
    assert.equal(batch.links.length, 1);
    assert.match(batch.links[0].name, /S01E01\.mp4$/);
    downloadResponse = await fetch(batch.links[0].url);
    assert.equal(downloadResponse.status, 206);
    assert.equal(await downloadResponse.text(), 'video');
    r = await call(`/api/proxy?profile=${xtream.id}&u=${encodeURIComponent('http://127.0.0.2/private')}`, cookie);
    assert.equal(r.status, 400);
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:xtream.id,type:'movie',format:'m3u'})});
    assert.equal(r.status,200);
    const playlist=await r.json();
    assert.equal(playlist.count,1);
    assert.match(playlist.text,/#EXTM3U/);
    assert.match(playlist.text,/\/movie\/demo\/abc\/200\.mp4/);
    // One-click details export must not trigger catalog-wide export or Studio selection.
    r = await call('/api/playlist-export', cookie, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:xtream.id,type:'movie',ids:['200'],format:'m3u',includeEntries:true,maxShows:1,limit:3000})});
    assert.equal(r.status,200);
    const quickFilm = await r.json();
    assert.deepEqual(quickFilm.entries.map(x=>x.parentId),['200']);
    r = await call('/api/playlist-export', cookie, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:xtream.id,type:'series',ids:['300'],format:'m3u',includeEntries:true,maxShows:1,limit:3000,season:'1'})});
    assert.equal(r.status,200);
    const quickSeason = await r.json();
    assert.equal(quickSeason.entries.length,1);
    assert.deepEqual(quickSeason.entries.map(x=>x.parentId),['300']);
    assert.match(quickSeason.entries[0].group,/Season 1/);
    // Order must come from the user's ordered IDs, not the provider's catalog order.
    r = await call('/api/profiles', cookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Ordering provider', kind: 'xtream', url: provider, username: 'order', password: 'abc' }) });
    const orderProfile = await r.json();
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:orderProfile.id,type:'movie',format:'m3u',ids:['202','200','201'],includeEntries:true})});
    assert.equal(r.status,200);
    const orderedResult=await r.json();
    assert.deepEqual(orderedResult.entries.map(x=>x.parentId),['202','200','201']);
    assert.deepEqual([...orderedResult.text.matchAll(/\/movie\/order\/abc\/(\d+)\.mp4/g)].map(x=>x[1]),['202','200','201']);
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:orderProfile.id,type:'movie',format:'txt',ids:['201','200'],includeEntries:true})});
    const orderedTxt=await r.json();
    assert.deepEqual(orderedTxt.entries.map(x=>x.parentId),['201','200']);
    assert.deepEqual([...orderedTxt.text.matchAll(/\/movie\/order\/abc\/(\d+)\.mp4/g)].map(x=>x[1]),['201','200']);
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:orderProfile.id,type:'movie',format:'txt',ids:[]})});
    assert.equal(r.status,400,'empty selection must not export entire library');
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:xtream.id,type:'series',format:'txt',maxShows:10})});
    const seriesExport=await r.json();
    assert.equal(seriesExport.count,1);
    assert.match(seriesExport.text,/\/series\/demo\/abc\/400\.mp4/);
    r = await call('/api/playlist-export',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:m3u.id,type:'movie',format:'m3u'})});
    const m3uExport=await r.json();
    assert.match(m3uExport.text,/Movie B/);
    assert.equal(m3uExport.credentialsIncluded,false);
    r = await call('/api/profiles/'+xtream.id, cookie, { method: 'DELETE' });
    assert.deepEqual(await r.json(), { ok: true });
  } finally {
    child.kill('SIGTERM');
    await new Promise(resolve => child.once('exit', resolve));
    await new Promise(resolve => mock.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
