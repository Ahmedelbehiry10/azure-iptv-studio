import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, normalizeSettings, sortItems, srtToVtt, prettyTime } from '../public/shared/nova-settings.js';
test('preferences defaults, allowlist and clamping', () => {
  assert.deepEqual(normalizeSettings({}), DEFAULT_SETTINGS);
  const s = normalizeSettings({ theme: '<script>', volume: 999, pageSize: -4, autoNext: true, images: 'false', hacker: 'x' });
  assert.equal(s.theme, 'midnight'); assert.equal(s.volume, 100); assert.equal(s.pageSize, 24);
  assert.equal(s.autoNext, true); assert.equal(s.images, true); assert.equal('hacker' in s, false);
});
test('sort does not mutate source list', () => {
  const a = [{ id: '2', name: 'z', year: 2020 }, { id: '1', name: 'a', year: 2024 }];
  assert.deepEqual(sortItems(a, 'name-asc').map(x => x.name), ['a', 'z']);
  assert.deepEqual(sortItems(a, 'newest').map(x => x.year), [2024, 2020]);
  assert.equal(a[0].name, 'z');
});
test('SRT external text converts to valid WebVTT timestamps', () => {
  assert.match(srtToVtt('1\r\n00:00:05,000 --> 00:00:07,200\r\nمرحبا'), /WEBVTT\n\n1\n00:00:05\.000 --> 00:00:07\.200/);
  assert.equal(srtToVtt('WEBVTT\n\n'), 'WEBVTT\n\n');
});
test('media time formatting', () => { assert.equal(prettyTime(65), '1:05'); assert.equal(prettyTime(3661), '1:01:01'); });
