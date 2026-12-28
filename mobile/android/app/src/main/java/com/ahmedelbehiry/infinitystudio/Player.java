package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.SurfaceView;
import android.view.View;
import android.widget.FrameLayout;

import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.CueGroup;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.CaptionStyleCompat;
import androidx.media3.ui.SubtitleView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executor;

/** The film under the page. The page draws the keys over it; the phone itself takes the film apart, whatever it is packed in. */
@OptIn(markerClass = UnstableApi.class)
final class Player implements androidx.media3.common.Player.Listener {
    interface Ear {
        void tell(String event, String text);
    }

    final FrameLayout stage;
    private final AspectRatioFrameLayout shape;
    private final SurfaceView surface;
    private final SubtitleView words;
    private final Context app;
    private final Ear ear;
    private final Executor work;
    private final Handler main = new Handler(Looper.getMainLooper());
    private ExoPlayer exo;
    private TrackSelectionParameters plain;
    private List<String> ways = new ArrayList<>();
    private Set<String> trusted = Set.of();
    private Map<String, String> headers = Map.of();
    private final Map<String, String> opened = new java.util.HashMap<>();
    private int way, tries, turn;
    private boolean live, started, landed;
    /** The film of a watch party: it goes on while the phone shows something else, since the others watch too. */
    boolean room;
    private long from;
    private String error = "", token = "";
    private final Runnable beat = this::beat;

    Player(Context app, Executor work, Ear ear) {
        this.app = app;
        this.work = work;
        this.ear = ear;
        stage = new FrameLayout(app);
        stage.setVisibility(View.GONE);
        shape = new AspectRatioFrameLayout(app);
        surface = new SurfaceView(app);
        words = new SubtitleView(app);
        dress(false);
        words.setApplyEmbeddedFontSizes(false);
        words.setFractionalTextSize(0.055f);
        words.setBottomPaddingFraction(0.07f);
        FrameLayout.LayoutParams middle = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, android.view.Gravity.CENTER);
        shape.addView(surface, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        stage.addView(shape, middle);
        stage.addView(words, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        stage.setLayoutParams(new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    /** The words of the film with a dark ground behind them, or with only an edge. */
    private void dress(boolean plate) {
        words.setStyle(new CaptionStyleCompat(Color.WHITE, plate ? Color.argb(190, 0, 0, 0) : Color.TRANSPARENT, Color.TRANSPARENT, plate ? CaptionStyleCompat.EDGE_TYPE_NONE : CaptionStyleCompat.EDGE_TYPE_OUTLINE, Color.BLACK, Typeface.create("sans-serif-medium", Typeface.NORMAL)));
    }

    boolean on() {
        return exo != null;
    }

    void play(JSONObject ask, List<String> ways, Map<String, String> headers, Set<String> trusted) {
        boolean next = ask.optBoolean("live"), again = exo != null && live && next && headers.equals(this.headers);
        if (again) {
            // From one channel to another the player stays, since a small box takes long to make a new one.
            main.removeCallbacksAndMessages(null);
            exo.stop();
            exo.clearMediaItems();
            words.setCues(null);
        } else stop();
        turn++;
        this.ways = known(ways, next);
        this.headers = headers;
        this.trusted = trusted;
        live = next;
        room = ask.optBoolean("room");
        // The film that waits stays in the memory of the app, and a box has little of it.
        boolean box = Hub.here(app);
        token = ask.optString("token");
        from = Math.max(0, ask.optLong("at")) * 1000;
        way = tries = 0;
        started = landed = false;
        error = "";
        surface.setVisibility(View.VISIBLE);
        if (!again) make(box);
        // In a watch party the call and the film are heard together, so the sound of the one must not stop the other.
        exo.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), !room);
        exo.setTrackSelectionParameters(plain);
        exo.setPlaybackSpeed(1f);
        exo.setVolume(1f);
        exo.setPlayWhenReady(true);
        stage.setVisibility(View.VISIBLE);
        load(this.ways.get(0));
        main.post(beat);
    }

    /** The kind of address that opened a channel of a server comes first for its other channels, so that none has to fail before. */
    private List<String> known(List<String> ways, boolean live) {
        List<String> out = new ArrayList<>(ways);
        String good = live ? opened.get(Uri.parse(ways.get(0)).getAuthority()) : null;
        if (good != null) for (String way : ways)
            if (end(way).equals(good)) {
                out.remove(way);
                out.add(0, way);
                break;
            }
        return out;
    }

    static String end(String way) {
        String path = way.replaceFirst("[?#].*$", "");
        return path.endsWith(".m3u8") ? "m3u8" : path.endsWith(".ts") ? "ts" : "";
    }

    private void make(boolean box) {
        DefaultHttpDataSource.Factory line = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(12000).setReadTimeoutMs(20000).setUserAgent(headers.getOrDefault("User-Agent", Net.AGENT));
        if (headers.containsKey("Referer")) line.setDefaultRequestProperties(Map.of("Referer", headers.get("Referer")));
        DefaultExtractorsFactory boxes = new DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true).setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS | DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES);
        exo = new ExoPlayer.Builder(app, new DefaultRenderersFactory(app).setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(app, Patient.over(line, false)), boxes))
                .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(live ? 20000 : 40000, live ? 40000 : 90000, live ? box ? 600 : 900 : box ? 1000 : 1500, live ? 2500 : 3500).setBackBuffer(live ? 0 : box ? 8000 : 20000, true).setTargetBufferBytes(box ? 48 << 20 : C.LENGTH_UNSET).build())
                .setSeekBackIncrementMs(10000).setSeekForwardIncrementMs(10000)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
                .setHandleAudioBecomingNoisy(true).setWakeMode(C.WAKE_MODE_NETWORK).build();
        plain = exo.getTrackSelectionParameters().buildUpon().setPreferredTextLanguage("ar").build();
        exo.addListener(this);
        exo.setVideoSurfaceView(surface);
    }

    private void load(String address) {
        MediaItem.Builder item = new MediaItem.Builder().setUri(Uri.parse(address));
        String path = String.valueOf(Uri.parse(address).getPath()).toLowerCase(Locale.ROOT);
        if (path.endsWith(".m3u8") || path.endsWith(".m3u")) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        exo.setMediaItem(item.build(), live ? C.TIME_UNSET : from);
        exo.prepare();
    }

    void stop() {
        main.removeCallbacksAndMessages(null);
        turn++;
        if (exo == null) return;
        Saves.watched = false;
        exo.release();
        exo = null;
        words.setCues(null);
        stage.setKeepScreenOn(false);
        stage.setVisibility(View.GONE);
    }

    void pause() {
        if (exo != null) exo.pause();
    }

    /** What a key of the page does. */
    void act(JSONObject ask) throws JSONException {
        if (exo == null) return;
        switch (ask.getString("cmd")) {
            case "play":
                if (exo.getPlaybackState() == ExoPlayer.STATE_ENDED) exo.seekToDefaultPosition();
                if (exo.getPlaybackState() == ExoPlayer.STATE_IDLE) again();
                exo.play();
                break;
            case "pause":
                exo.pause();
                break;
            case "seek":
                exo.seekTo(Math.max(0, Math.round(ask.getDouble("t") * 1000)));
                break;
            case "speed":
                exo.setPlaybackSpeed((float) Math.min(3, Math.max(0.25, ask.getDouble("v"))));
                break;
            case "fit":
                // Filled means that every part of the picture is still there: nothing is cut off.
                shape.setResizeMode(ask.optBoolean("fill") ? AspectRatioFrameLayout.RESIZE_MODE_FILL : ask.optBoolean("crop") ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : AspectRatioFrameLayout.RESIZE_MODE_FIT);
                break;
            case "duck":
                // While the assistant is spoken with, the film goes on softly.
                exo.setVolume(ask.optBoolean("on") ? 0.18f : 1f);
                break;
            case "loud":
                exo.setVolume((float) Math.min(1, Math.max(0, ask.getDouble("v"))));
                break;
            case "words":
                words.setFractionalTextSize(0.055f * (float) Math.min(2, Math.max(0.5, ask.getDouble("v"))));
                if (ask.has("plate")) dress(ask.optBoolean("plate"));
                break;
            case "lift":
                // The keys of a television stand where the words are, so the words go above them.
                words.setBottomPaddingFraction(ask.optBoolean("on") ? 0.27f : 0.07f);
                break;
            case "track":
                choose(exo, ask.getString("kind"), ask.getString("k"));
                break;
            default:
        }
        tell();
    }

    static int kind(String name) {
        return "text".equals(name) ? C.TRACK_TYPE_TEXT : "video".equals(name) ? C.TRACK_TYPE_VIDEO : C.TRACK_TYPE_AUDIO;
    }

    /** "" is by itself, "off" is none, and "2:0" is one of the tracks that were told. */
    static void choose(ExoPlayer exo, String name, String key) {
        int type = kind(name);
        var how = exo.getTrackSelectionParameters().buildUpon().clearOverridesOfType(type).setTrackTypeDisabled(type, "off".equals(key));
        if (key.matches("\\d+:\\d+")) {
            List<Tracks.Group> all = exo.getCurrentTracks().getGroups();
            String[] k = key.split(":");
            int g = Integer.parseInt(k[0]), t = Integer.parseInt(k[1]);
            if (g < all.size() && all.get(g).getType() == type && t < all.get(g).length) how.setOverrideForType(new TrackSelectionOverride(all.get(g).getMediaTrackGroup(), t));
        }
        exo.setTrackSelectionParameters(how.build());
    }

    /** The languages and the pictures of a film, for the page. */
    static String tracks(String token, Tracks now) {
        try {
            JSONObject out = new JSONObject().put("token", token);
            for (String name : new String[]{"audio", "text", "video"}) {
                JSONArray list = new JSONArray();
                List<Tracks.Group> all = now.getGroups();
                for (int g = 0; g < all.size(); g++) {
                    Tracks.Group one = all.get(g);
                    if (one.getType() != kind(name)) continue;
                    for (int t = 0; t < one.length; t++) {
                        Format f = one.getTrackFormat(t);
                        list.put(new JSONObject().put("k", g + ":" + t).put("lang", f.language == null ? "" : new Locale(f.language).getDisplayLanguage(new Locale("ar"))).put("name", f.label == null ? "" : f.label).put("codec", f.sampleMimeType == null ? "" : f.sampleMimeType.substring(f.sampleMimeType.indexOf('/') + 1)).put("ch", Math.max(0, f.channelCount)).put("h", Math.max(0, f.height)).put("on", one.isTrackSelected(t)).put("can", one.isTrackSupported(t, true)));
                    }
                }
                out.put(name, list);
            }
            return out.toString();
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    @Override
    public void onTracksChanged(Tracks now) {
        if (now.isEmpty()) return;
        ear.tell("tracks", tracks(token, now));
        if (now.containsType(C.TRACK_TYPE_VIDEO) && !now.isTypeSupported(C.TRACK_TYPE_VIDEO, true)) fail("format");
    }

    @Override
    public void onVideoSizeChanged(VideoSize size) {
        if (size.width > 0 && size.height > 0) shape.setAspectRatio(size.width * size.pixelWidthHeightRatio / size.height);
        tell();
    }

    @Override
    public void onCues(CueGroup now) {
        words.setCues(now.cues);
    }

    @Override
    public void onRenderedFirstFrame() {
        started = true;
        tries = 0;
        if (live) opened.put(Uri.parse(ways.get(way)).getAuthority(), end(ways.get(way)));
        tell();
    }

    @Override
    public void onPlaybackStateChanged(int state) {
        // A channel has no end: the server only shut the line.
        if (state == ExoPlayer.STATE_ENDED && live) later(1200, this::again);
        else if (state == ExoPlayer.STATE_READY && !started && !exo.getCurrentTracks().containsType(C.TRACK_TYPE_VIDEO)) started = true;
        tell();
    }

    @Override
    public void onIsPlayingChanged(boolean playing) {
        tell();
    }

    @Override
    public void onPlayWhenReadyChanged(boolean will, int why) {
        tell();
    }

    private void later(long ms, Runnable go) {
        int mine = turn;
        main.postDelayed(() -> {
            if (mine == turn && exo != null) go.run();
        }, ms);
    }

    /** Opens the same way once more, at the same place. */
    private void again() {
        error = "";
        if (live) exo.seekToDefaultPosition();
        exo.prepare();
        tell();
    }

    @Override
    public void onPlayerError(PlaybackException e) {
        if (e.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
            again();
            return;
        }
        boolean line = e.errorCode >= 2000 && e.errorCode < 3000;
        if (started && tries < 6 && (line || live)) {
            tries++;
            later(700L * tries, this::again);
            tell();
            return;
        }
        if (!started && !landed && line) {
            // The server may point to the film in a way that the player does not follow.
            landed = true;
            int mine = turn;
            String now = ways.get(way);
            work.execute(() -> {
                String real = Net.land(now, trusted, headers);
                main.post(() -> {
                    if (mine != turn || exo == null) return;
                    if (real.equals(now)) next(e);
                    else load(real);
                });
            });
            return;
        }
        next(e);
    }

    private void next(PlaybackException e) {
        if (!started && ++way < ways.size()) {
            landed = false;
            load(ways.get(way));
            return;
        }
        String why = "line";
        for (Throwable t = e; t != null; t = t.getCause())
            if (t instanceof HttpDataSource.InvalidResponseCodeException) {
                int code = ((HttpDataSource.InvalidResponseCodeException) t).responseCode;
                why = code == 404 || code == 410 ? "gone" : code == 401 || code == 403 || code == 456 || code == 458 || code == 429 ? "refused" : "server";
            }
        fail(e.errorCode >= 3000 && e.errorCode < 5000 ? "format" : why);
    }

    private void fail(String why) {
        error = why;
        // The picture of the channel before does not stay behind the words.
        if (!started) surface.setVisibility(View.INVISIBLE);
        tell();
    }

    private void beat() {
        tell();
        main.postDelayed(beat, 500);
    }

    private void tell() {
        if (exo == null) return;
        try {
            long whole = exo.getDuration();
            VideoSize size = exo.getVideoSize();
            int state = exo.getPlaybackState();
            // The screen stays lit for as long as a film runs or is on its way, and may sleep once it is paused, has ended or has failed.
            stage.setKeepScreenOn(exo.getPlayWhenReady() && error.isEmpty() && (live || state != ExoPlayer.STATE_ENDED));
            ear.tell("film", new JSONObject().put("token", token).put("t", exo.getCurrentPosition() / 1000.0).put("d", whole == C.TIME_UNSET || live ? 0 : whole / 1000.0).put("b", exo.getBufferedPosition() / 1000.0)
                    .put("playing", exo.isPlaying()).put("want", exo.getPlayWhenReady()).put("wait", error.isEmpty() && (state == ExoPlayer.STATE_BUFFERING || state == ExoPlayer.STATE_IDLE)).put("ended", state == ExoPlayer.STATE_ENDED && !live).put("started", started)
                    .put("w", Math.round(size.width * size.pixelWidthHeightRatio)).put("h", size.height).put("error", error).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
