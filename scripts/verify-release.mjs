import { access, stat } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = [
  'desktop/party.mjs','desktop/self-cert.mjs','public/party/call.js','public/party/gate.js','public/shared/tv-hub.js','public/azure-party.css','public/azure-lists.css','public/azure-evening.css','public/azure-room.css','public/azure-room.js','public/azure-room-worker.js','public/assets/room/night/posl.webp','public/assets/room/day/posl.webp','public/shared/party-page.js','public/shared/playlists-view.js','public/shared/pop-select.js','public/azure-core.css','desktop/crests.mjs','desktop/sports-remind.mjs','desktop/match-task.cjs','public/shared/match-alert.js','public/shared/sports-ask.js','public/shared/sports-stage.js','public/shared/match-poster.js','public/shared/light-core.js','public/azure-theme.css','public/azure-ui-655.js','public/azure-epg-656.js','public/azure-update.js','public/azure-indexing.js','public/shared/index-report.js','public/azure-space.css','public/azure-space.js','public/azure-space-worker.js','public/azure-stark.css','public/azure-stark.js','public/azure-stark-worker.js','public/shared/jarvis-seats.js','public/shared/scene-pictures.js','public/azure-gate.css','public/azure-gate.js','public/azure-gate-worker.js',...['temple.webp','mask.webp','ring.webp','ringlight.png','flame.webp'].map(f=>'public/assets/gate/'+f),'desktop/poster-match.mjs','desktop/chatgpt-login.mjs','desktop/ai-client.mjs','desktop/ai-service.mjs','desktop/smart-search.mjs','public/shared/assistant.js','public/shared/talk.js','public/shared/orbit.js','public/shared/sports-view.js','public/shared/sports-channels.js','public/azure-sports.css','desktop/sports-board.mjs','desktop/sports-join.mjs','desktop/sports-leagues.mjs','desktop/sports-sources.mjs','public/shared/speech-script.js','public/shared/living-scene.js','desktop/assistant-chat.mjs','desktop/gemini-live.mjs','desktop/windows-voice.mjs','public/shared/assistant-settings.js','public/shared/work-match.js','public/azure-nav.js','public/shared/library-side.js','desktop/library-filters.mjs','desktop/rating-keys.mjs','desktop/background-index.cjs','desktop/updater.cjs','desktop/xmltv.mjs','desktop/airplay-requirements.txt','public/party/guest.html','public/party/guest.js','public/party/host.js',
  'public/party/lounge.css','public/party/lounge.js','public/party/online.js',
  'public/party/rtc.js','public/party/social.js','public/party/voice.js','public/party/mic.js',
  'public/party/ticket.js','public/party/qr.js','public/party/qr-license.txt',
  'desktop/catalog-ratings.mjs','desktop/tv-receivers.mjs','desktop/title-identity.mjs','desktop/media-range.mjs','desktop/seek-cache.mjs','desktop/realtime-voice.mjs','desktop/renewal-reminders.cjs','desktop/subscriptions.mjs','public/shared/conversation.js','public/shared/player-tooltip.js','public/shared/multilingual.js',
  'public/shared/cast-search.js','desktop/series-family.mjs',
  'tools/discovery/semantic.onnx','tools/discovery/tokenizer.json','tools/discovery/whisper-small-q5_1.bin','tools/whisper/whisper-cli.exe','tools/whisper/whisper-server.exe','desktop/web-discovery.mjs','desktop/speech-session.mjs','desktop/story-search.mjs','desktop/drive-upload.mjs','public/shared/voice-search.js',
  'desktop/offline-library.mjs','desktop/episode-search.mjs','desktop/public-metadata.mjs','desktop/title-art.mjs','desktop/backup.mjs','desktop/backup-flow.cjs','desktop/index-folder.cjs','desktop/data-home.cjs','desktop/breathe.mjs','desktop/backend-link.cjs','desktop/backend-host.cjs','desktop/backend-child.mjs','desktop/voice-line.mjs','desktop/semantic-child.mjs','public/shared/backup-view.js','public/shared/series-seasons.js',
  'public/shared/library-presentation.js',
  
  'public/assets/cinema-auditorium.webp',
  'public/assets/fonts/NotoSansArabic-Regular.ttf',
  'public/assets/fonts/NotoSansArabic-Bold.ttf',
  'public/assets/fonts/LICENSE-Noto.txt',
  'public/shared/player-queue.js','public/vendor/artplayer.js','public/vendor/artplayer.css','public/shared/artplayer-host.js','desktop/studio-download.cjs','desktop/playlist-import.mjs','tools/rclone.exe','desktop/live-stream.mjs','desktop/drive-library.mjs','public/shared/offline-browser.js','public/shared/card-ratings.js','tools/yt-dlp.exe','tools/ffmpeg.exe','tools/ffprobe.exe','public/index.html','public/shared/cinema-pro.js','public/app.js','public/shared/nova-core.js','public/shared/nova-settings.js','public/shared/playlist-export.js','desktop/download-manager.cjs','desktop/playlist-save.cjs','public/shared/quick-playlist.js','public/shared/nova-search.js','public/shared/nova-epg.js','public/shared/nova-diagnostics.js','public/shared/unified-library.js','desktop/catalog-index.mjs','public/shared/catalog-cache.js','public/shared/playlist-projects.js','desktop/ffmpeg.cjs','public/vendor/hls.min.js','desktop/main.cjs','desktop/mpv-controller.cjs','desktop/native-embed.cjs','desktop/preload.cjs','desktop/assets/infinity.ico','public/assets/infinity-mark.svg','public/infinity.css','public/infinity-intro.js','desktop/old-name.cjs','branding/Infinity_Studio_dark.png','branding/make-logo.mjs','public/assets/infinity-icon.svg','scripts/verify-packaged-azure.cjs','server.mjs'];
let missing = false;
for (const name of files) {
  try { const st = await stat(join(root,name)); if (!st.isFile() || st.size < 10) throw Error('empty'); }
  catch { console.error(`REQUIRED BUILD FILE MISSING: ${name}`); missing = true; }
}
if (missing) {
  console.error('Run npm install to install dependencies and bundle hls.js, then rebuild.');
  process.exitCode = 1;
} else {
  console.log('Infinity Studio release assets verified (including offline hls.js and the new single-control player).');
}
