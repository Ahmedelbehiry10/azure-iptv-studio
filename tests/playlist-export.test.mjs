import test from 'node:test';import assert from 'node:assert/strict';
import { playlistText,sanitizeM3uField } from '../public/shared/playlist-export.js';
test('M3U exporter sanitizes metadata and excludes non-http links',()=>{
 const output=playlistText([{name:'Film\nName"',group:'A\r\nB',url:'https://example.com/video.mp4'},{name:'danger',url:'file:///a'}]);
 assert.match(output,/#EXTM3U/);assert.match(output,/Film Name'/);assert.match(output,/group-title="A  B"/);
 assert.doesNotMatch(output,/file:\/\/\//);
 assert.equal(sanitizeM3uField('A\nB'),'A B');
});
test('IDM TXT exporter formats direct URLs one per line',()=>{
 const output=playlistText([{url:'https://example.com/a.mp4'},{url:'https://example.com/b.mp4'}],'txt');
 assert.equal(output,'https://example.com/a.mp4\r\nhttps://example.com/b.mp4\r\n');
});
