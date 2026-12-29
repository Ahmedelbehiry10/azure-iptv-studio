package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.graphics.SurfaceTexture;
import android.media.Image;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.net.Uri;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.Surface;

import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.ForwardingAudioSink;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * A film for the friends that the page cannot take apart itself: Dolby and DTS sound, old boxes such as AVI, HEVC on phones whose
 * page has none. The player of the app plays it out of sight and gives the page a picture and a sound that every page knows.
 * What the page reads is a row of parcels: kind (1), whether a picture stands alone (1), length (4), time of the film (8), time that
 * plays now (8), and then H.264, or the rate of the sound (4) and its two ears in 16 bits.
 */
@OptIn(markerClass = UnstableApi.class)
final class Studio implements androidx.media3.common.Player.Listener {
    private static final int HEAD = 22, MOST = 900;
    /** The player counts the time of its parts from here. */
    private static final long FROM = 1_000_000_000_000L;
    private final Context app;
    private final Player.Ear ear;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final LinkedBlockingQueue<byte[]> out = new LinkedBlockingQueue<>();
    private ExoPlayer exo;
    private Painter painter;
    private List<String> ways = List.of();
    private Map<String, String> headers = Map.of();
    private Set<String> trusted = Set.of();
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private int way, tries, turn;
    /** The film ran at least once, and the server was already asked where it points to. */
    private boolean started, landed;
    private boolean live;
    private long from;
    private String token = "", error = "";
    private volatile boolean closed = true, moving, needKey = true;
    private volatile long place, placeAt;

    Studio(Context app, Player.Ear ear) {
        this.app = app;
        this.ear = ear;
    }

    boolean on() {
        return !closed;
    }

    void play(String token, List<String> ways, Map<String, String> headers, Set<String> trusted, boolean live, double at) {
        stop();
        closed = false;
        this.token = token;
        this.ways = ways;
        this.headers = headers;
        this.trusted = trusted;
        started = landed = false;
        tries = 0;
        turn++;
        this.live = live;
        from = Math.max(0, Math.round(at * 1000));
        way = 0;
        error = "";
        needKey = true;
        place = from;
        out.clear();
        painter = new Painter();
        DefaultHttpDataSource.Factory line = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(12000).setReadTimeoutMs(20000).setUserAgent(headers.getOrDefault("User-Agent", Net.AGENT));
        if (headers.containsKey("Referer")) line.setDefaultRequestProperties(Map.of("Referer", headers.get("Referer")));
        DefaultExtractorsFactory boxes = new DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true).setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS | DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES);
        DefaultRenderersFactory parts = new DefaultRenderersFactory(app) {
            @Override
            protected AudioSink buildAudioSink(Context context, boolean asFloat, boolean withSpeed) {
                AudioSink real = super.buildAudioSink(context, false, withSpeed);
                return real == null ? null : new Listener(real);
            }
        };
        exo = new ExoPlayer.Builder(app, parts.setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(app, Patient.over(line, true)), boxes))
                .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(20000, 60000, 1500, 3000).build())
                .setWakeMode(C.WAKE_MODE_NETWORK).build();
        exo.setTrackSelectionParameters(exo.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build());
        exo.addListener(this);
        // The page gives the sound to this phone too, together with the picture.
        exo.setVolume(0);
        exo.setPlayWhenReady(true);
        ExoPlayer mine = exo;
        painter.begin(surface -> main.post(() -> {
            if (exo != mine) return;
            // The film begins on the glass where it stays: some devices show nothing more after a film was moved to another one.
            mine.setVideoSurface(surface);
            load(ways.get(0));
        }), why -> main.post(() -> {
            if (exo == mine) fail("format");
        }));
        main.post(this::beat);
    }

    private void load(String address) {
        String path = String.valueOf(Uri.parse(address).getPath()).toLowerCase(Locale.ROOT);
        MediaItem.Builder item = new MediaItem.Builder().setUri(Uri.parse(address));
        if (path.endsWith(".m3u8") || path.endsWith(".m3u")) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        exo.setMediaItem(item.build(), live ? C.TIME_UNSET : from);
        exo.prepare();
    }

    void act(String what, double t) {
        if (exo == null) return;
        if ("play".equals(what)) {
            if (exo.getPlaybackState() == ExoPlayer.STATE_IDLE && exo.getMediaItemCount() > 0) {
                error = "";
                exo.prepare();
            }
            exo.play();
        }
        if ("pause".equals(what)) exo.pause();
        if ("seek".equals(what)) {
            if (exo.getMediaItemCount() > 0) exo.seekTo(Math.max(0, Math.round(t * 1000)));
            else from = Math.max(0, Math.round(t * 1000));
        }
        tell();
    }

    /** Another language of the sound, or words of the film: "off" is none, and "2:0" is one of the tracks that were told. */
    void choose(String kind, String key) {
        if (exo == null || !("audio".equals(kind) || "text".equals(kind))) return;
        Player.choose(exo, kind, key);
    }

    /** The words of the film. The page writes them over the picture. */
    @Override
    public void onCues(CueGroup now) {
        StringBuilder words = new StringBuilder();
        for (Cue one : now.cues) if (one.text != null) words.append(words.length() > 0 ? "\n" : "").append(one.text);
        try {
            ear.tell("studio-words", new JSONObject().put("token", token).put("words", words.toString()).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    void stop() {
        closed = true;
        turn++;
        main.removeCallbacksAndMessages(null);
        if (exo != null) exo.release();
        exo = null;
        if (painter != null) painter.close();
        painter = null;
        out.clear();
        out.add(new byte[0]);
    }

    @Override
    public void onVideoSizeChanged(VideoSize size) {
        if (painter != null && size.width > 0 && size.height > 0) painter.size(size.width * size.pixelWidthHeightRatio / size.height, size.height);
    }

    @Override
    public void onTracksChanged(Tracks now) {
        ear.tell("studio-tracks", Player.tracks(token, now));
        if (now.containsType(C.TRACK_TYPE_VIDEO) && !now.isTypeSupported(C.TRACK_TYPE_VIDEO, true)) fail("format");
    }

    @Override
    public void onPositionDiscontinuity(androidx.media3.common.Player.PositionInfo was, androidx.media3.common.Player.PositionInfo is, int why) {
        needKey = true;
        // What waits belongs to the place before.
        if (!closed) out.clear();
        if (painter != null) painter.key();
        now();
    }

    @Override
    public void onIsPlayingChanged(boolean playing) {
        tell();
    }

    @Override
    public void onPlaybackStateChanged(int state) {
        if (state == ExoPlayer.STATE_READY) {
            started = true;
            tries = 0;
        }
        if (state == ExoPlayer.STATE_ENDED && live && exo != null) {
            exo.seekToDefaultPosition();
            exo.prepare();
        }
        tell();
    }

    @Override
    public void onPlayerError(PlaybackException e) {
        if (exo == null) return;
        if (e.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
            exo.seekToDefaultPosition();
            exo.prepare();
            return;
        }
        boolean line = e.errorCode >= 2000 && e.errorCode < 3000;
        // A server that allows one line may still count the one before when the film is moved or goes on, and any line can break.
        if ((started || landed && tries < 3) && line && tries < 8) {
            int mine = turn;
            main.postDelayed(() -> {
                if (mine != turn || exo == null) return;
                if (live) exo.seekToDefaultPosition();
                exo.prepare();
            }, 600L * ++tries);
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
        tell();
    }

    private void now() {
        if (exo == null) return;
        place = exo.getCurrentPosition();
        placeAt = System.nanoTime();
        moving = exo.isPlaying();
    }

    /** Where the film is, as told to other threads. */
    private double at() {
        return place + (moving ? (System.nanoTime() - placeAt) / 1e6 : 0);
    }

    private void beat() {
        if (exo == null) return;
        now();
        tell();
        // A film that stands goes on as the same picture: a line that is silent for half a minute is dropped on the way.
        if (!moving && painter != null) painter.again();
        main.postDelayed(this::beat, 400);
    }

    private void tell() {
        if (exo == null) return;
        now();
        try {
            long whole = exo.getDuration();
            ear.tell("studio", new JSONObject().put("token", token).put("t", place / 1000.0).put("d", whole == C.TIME_UNSET || live ? 0 : whole / 1000.0).put("playing", moving).put("want", exo.getPlayWhenReady()).put("ended", exo.getPlaybackState() == ExoPlayer.STATE_ENDED && !live).put("error", error).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /* ---- the parcels ---- */

    static byte[] parcel(int kind, boolean key, double time, double now, byte[] front, ByteBuffer body) {
        ByteBuffer b = ByteBuffer.allocate(HEAD + front.length + body.remaining());
        b.put((byte) kind).put((byte) (key ? 1 : 0)).putInt(front.length + body.remaining()).putDouble(time).putDouble(now).put(front).put(body);
        return b.array();
    }

    private void send(byte[] parcel, boolean picture, boolean key) {
        if (closed) return;
        // The page is slow or away: what waits is let go, and the picture goes on from one that stands alone.
        if (out.size() > MOST) {
            out.clear();
            needKey = true;
        }
        if (picture) {
            if (needKey && !key) {
                if (painter != null) painter.key();
                return;
            }
            needKey = false;
        }
        out.add(parcel);
    }

    /** What the page reads, for as long as the film is on. */
    InputStream read() {
        return new InputStream() {
            private byte[] now = new byte[0];
            private int at;
            private boolean shut;

            @Override
            public int read() throws IOException {
                byte[] one = new byte[1];
                return read(one, 0, 1) < 0 ? -1 : one[0] & 0xff;
            }

            @Override
            public int read(byte[] to, int off, int size) throws IOException {
                if (size == 0) return 0;
                while (at >= now.length) {
                    if (shut) return -1;
                    try {
                        byte[] next = out.poll(1, TimeUnit.SECONDS);
                        if (next == null) {
                            if (closed) return -1;
                            continue;
                        }
                        if (next.length == 0) return -1;
                        now = next;
                        at = 0;
                    } catch (InterruptedException e) {
                        throw new IOException("closed");
                    }
                }
                int n = Math.min(size, now.length - at);
                System.arraycopy(now, at, to, off, n);
                at += n;
                return n;
            }

            @Override
            public int available() {
                return 0;
            }

            @Override
            public void close() {
                shut = true;
            }
        };
    }

    /** Hears the sound on its way to the loudspeaker. */
    private final class Listener extends ForwardingAudioSink {
        private int rate, ears, code;
        private long last = C.TIME_UNSET;

        Listener(AudioSink real) {
            super(real);
        }

        @Override
        public void configure(AudioSink.AudioSinkConfig how) throws ConfigurationException {
            Format f = how.format;
            rate = f.sampleRate;
            ears = f.channelCount;
            code = f.pcmEncoding;
            super.configure(how);
        }

        @Override
        public boolean handleBuffer(ByteBuffer sound, long time, int count) throws InitializationException, WriteException {
            // A part that the sink could not take whole comes again with the same time.
            if (time != last && code == C.ENCODING_PCM_16BIT && ears > 0 && sound.remaining() > 0) {
                last = time;
                send(parcel(2, true, (time >= FROM ? time - FROM : time) / 1000.0, at(), rateOf(rate), two(sound.duplicate().order(ByteOrder.LITTLE_ENDIAN), ears)), false, true);
            }
            return super.handleBuffer(sound, time, count);
        }

        @Override
        public void flush() {
            last = C.TIME_UNSET;
            super.flush();
        }
    }

    private static byte[] rateOf(int rate) {
        return ByteBuffer.allocate(4).putInt(rate).array();
    }

    /** Any number of loudspeakers for two ears: the middle and the sides go to both, softer. */
    static ByteBuffer two(ByteBuffer in, int ears) {
        int n = in.remaining() / 2 / ears;
        ByteBuffer to = ByteBuffer.allocate(n * 4).order(ByteOrder.LITTLE_ENDIAN);
        int[] s = new int[ears];
        for (int i = 0; i < n; i++) {
            for (int k = 0; k < ears; k++) s[k] = in.getShort();
            double l = s[0], r = ears > 1 ? s[1] : s[0];
            if (ears >= 6) {
                l = (l + .707 * s[2] + .707 * s[4]) * .6;
                r = (r + .707 * s[2] + .707 * s[5]) * .6;
            } else if (ears == 3) {
                l = (l + .707 * s[2]) * .7;
                r = (r + .707 * s[2]) * .7;
            }
            to.putShort((short) Math.max(-32768, Math.min(32767, l))).putShort((short) Math.max(-32768, Math.min(32767, r)));
        }
        to.flip();
        return to;
    }

    /* ---- the picture ---- */

    private interface Give<T> {
        void take(T what);
    }

    /** Dots as the screen has them, from the lowest row up, to light and two colours as H.264 has them, from the highest row down. The colours are those of BT.709, which the page takes for granted. */
    static void yuv(byte[] rgba, int w, int h, byte[] light, byte[] blue, byte[] red) {
        for (int y = 0; y < h; y++) {
            int from = (h - 1 - y) * w * 4, to = y * w;
            for (int x = 0; x < w; x++, from += 4) {
                int r = rgba[from] & 255, g = rgba[from + 1] & 255, b = rgba[from + 2] & 255;
                light[to + x] = (byte) ((47 * r + 157 * g + 16 * b + 128 >> 8) + 16);
                if ((x & 1) == 0 && (y & 1) == 0) {
                    int c = y / 2 * (w / 2) + x / 2;
                    blue[c] = (byte) ((-26 * r - 86 * g + 112 * b + 128 >> 8) + 128);
                    red[c] = (byte) ((112 * r - 102 * g - 10 * b + 128 >> 8) + 128);
                }
            }
        }
    }

    /** Lays rows into a plane whose rows, and whose dots, may stand apart. */
    static void lay(byte[] from, int w, int h, ByteBuffer to, int row, int step) {
        int start = to.position();
        for (int y = 0; y < h; y++) {
            if (step == 1) {
                to.position(start + y * row);
                to.put(from, y * w, w);
            } else for (int x = 0; x < w; x++) to.put(start + y * row + x * step, from[y * w + x]);
        }
    }

    /** The size that travels. H.264 is made of squares of 16 dots, and some phones show stripes or nothing for a side that ends inside one. */
    static int[] paper(float shape, int height) {
        int near = Math.round(Math.min(Math.min(720, 1280 / shape), Math.max(240, height)) / 16) * 16;
        int[] best = {16, 16};
        float off = Float.MAX_VALUE;
        // The nearest height that hardly stretches the picture.
        for (int step : new int[]{0, -16, 16, -32, 32, -48, 48}) {
            int h = near + step, w = Math.round(h * shape / 16) * 16;
            if (h < 16 || w < 16 || h > 720 || w > 1280) continue;
            float now = Math.abs(w / (float) h / shape - 1);
            if (now < off) {
                off = now;
                best = new int[]{w, h};
            }
            if (off < .02f) break;
        }
        return best;
    }

    /** Takes each picture of the film, makes it small enough to travel, and writes it as H.264. */
    private final class Painter {
        private static final String POINT = "attribute vec4 p;attribute vec4 q;uniform mat4 m;varying vec2 v;void main(){gl_Position=p;v=(m*q).xy;}";
        private static final String COLOUR = "#extension GL_OES_EGL_image_external : require\nprecision mediump float;varying vec2 v;uniform samplerExternalOES s;void main(){gl_FragColor=texture2D(s,v);}";
        private final HandlerThread thread = new HandlerThread("studio");
        private Handler hand;
        private EGLDisplay display = EGL14.EGL_NO_DISPLAY;
        private EGLContext context = EGL14.EGL_NO_CONTEXT;
        private EGLSurface small = EGL14.EGL_NO_SURFACE, wide = EGL14.EGL_NO_SURFACE;
        private EGLConfig config;
        private SurfaceTexture film;
        private Surface door, paper;
        private MediaCodec pen;
        /** A pen that is a program and not a part of the device may write a black film when the picture comes over the glass. It gets the dots themselves. */
        private boolean byHand;
        private final ArrayDeque<Integer> free = new ArrayDeque<>();
        private ByteBuffer dots;
        private byte[] rgba, light, blue, red;
        private byte[] front = new byte[0];
        private int program, texture, w, h;
        private long drawn;
        private int painted;
        private final float[] turn = new float[16];
        private final FloatBuffer corners = floats(-1, -1, 1, -1, -1, 1, 1, 1), sides = floats(0, 0, 1, 0, 0, 1, 1, 1);
        private Give<String> lost;

        void begin(Give<Surface> ready, Give<String> lost) {
            this.lost = lost;
            thread.start();
            hand = new Handler(thread.getLooper());
            run(() -> {
                display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
                int[] v = new int[2];
                if (!EGL14.eglInitialize(display, v, 0, v, 1)) throw new IllegalStateException("egl");
                EGLConfig[] all = new EGLConfig[1];
                int[] n = new int[1];
                EGL14.eglChooseConfig(display, new int[]{EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT, 0x3142, 1, EGL14.EGL_NONE}, 0, all, 0, 1, n, 0);
                if (n[0] < 1) throw new IllegalStateException("config");
                config = all[0];
                context = EGL14.eglCreateContext(display, config, EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0);
                small = EGL14.eglCreatePbufferSurface(display, config, new int[]{EGL14.EGL_WIDTH, 16, EGL14.EGL_HEIGHT, 16, EGL14.EGL_NONE}, 0);
                EGL14.eglMakeCurrent(display, small, small, context);
                int[] t = new int[1];
                GLES20.glGenTextures(1, t, 0);
                texture = t[0];
                GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texture);
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
                program = GLES20.glCreateProgram();
                for (int k = 0; k < 2; k++) {
                    int one = GLES20.glCreateShader(k == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER);
                    GLES20.glShaderSource(one, k == 0 ? POINT : COLOUR);
                    GLES20.glCompileShader(one);
                    GLES20.glAttachShader(program, one);
                }
                GLES20.glLinkProgram(program);
                film = new SurfaceTexture(texture);
                film.setOnFrameAvailableListener(x -> run(this::draw), hand);
                door = new Surface(film);
                ready.take(door);
            });
        }

        /** The film told its shape. The paper is cut once: later sizes of a channel are drawn on the same one. */
        void size(float shape, int height) {
            run(() -> {
                if (pen != null) return;
                pen = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC);
                byHand = !Room.hard(pen.getCodecInfo());
                int[] cut = paper(shape, byHand ? Math.min(480, height) : height);
                w = cut[0];
                h = cut[1];
                MediaFormat how = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h);
                how.setInteger(MediaFormat.KEY_COLOR_FORMAT, byHand ? MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible : MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
                if (byHand) {
                    how.setInteger(MediaFormat.KEY_COLOR_STANDARD, MediaFormat.COLOR_STANDARD_BT709);
                    how.setInteger(MediaFormat.KEY_COLOR_RANGE, MediaFormat.COLOR_RANGE_LIMITED);
                    how.setInteger(MediaFormat.KEY_COLOR_TRANSFER, MediaFormat.COLOR_TRANSFER_SDR_VIDEO);
                }
                how.setInteger(MediaFormat.KEY_BIT_RATE, h > 500 ? 5_000_000 : 2_500_000);
                how.setInteger(MediaFormat.KEY_FRAME_RATE, 30);
                how.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2);
                pen.setCallback(new MediaCodec.Callback() {
                    @Override
                    public void onInputBufferAvailable(MediaCodec c, int k) {
                        if (byHand) free.add(k);
                    }

                    @Override
                    public void onOutputBufferAvailable(MediaCodec c, int k, MediaCodec.BufferInfo i) {
                        try {
                            ByteBuffer b = c.getOutputBuffer(k);
                            if (b != null && i.size > 0) {
                                b.position(i.offset).limit(i.offset + i.size);
                                if ((i.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) {
                                    front = new byte[i.size];
                                    b.get(front);
                                } else {
                                    boolean key = (i.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0;
                                    send(parcel(1, key, i.presentationTimeUs / 1000.0, at(), key ? front : new byte[0], b), true, key);
                                }
                            }
                            c.releaseOutputBuffer(k, false);
                        } catch (IllegalStateException closed) {
                            // The film was changed meanwhile.
                        }
                    }

                    @Override
                    public void onError(MediaCodec c, MediaCodec.CodecException e) {
                        lost.take("pen");
                    }

                    @Override
                    public void onOutputFormatChanged(MediaCodec c, MediaFormat f) {
                        // The page finds the size in the picture itself.
                    }
                }, hand);
                pen.configure(how, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
                if (byHand) {
                    wide = EGL14.eglCreatePbufferSurface(display, config, new int[]{EGL14.EGL_WIDTH, w, EGL14.EGL_HEIGHT, h, EGL14.EGL_NONE}, 0);
                    dots = ByteBuffer.allocateDirect(w * h * 4);
                    rgba = new byte[w * h * 4];
                    light = new byte[w * h];
                    blue = new byte[w * h / 4];
                    red = new byte[w * h / 4];
                } else {
                    paper = pen.createInputSurface();
                    wide = EGL14.eglCreateWindowSurface(display, config, paper, new int[]{EGL14.EGL_NONE}, 0);
                }
                pen.start();
            });
        }

        private void draw() {
            if (film == null) return;
            EGL14.eglMakeCurrent(display, wide == EGL14.EGL_NO_SURFACE ? small : wide, wide == EGL14.EGL_NO_SURFACE ? small : wide, context);
            film.updateTexImage();
            if (wide == EGL14.EGL_NO_SURFACE) return;
            long now = System.nanoTime();
            // Sport of 50 pictures a second goes out as 25 to 30.
            if (now - drawn < 24_000_000L) return;
            film.getTransformMatrix(turn);
            paint(now);
        }

        /** The last picture once more. */
        void again() {
            run(() -> {
                long now = System.nanoTime();
                if (film == null || drawn == 0 || wide == EGL14.EGL_NO_SURFACE || now - drawn < 300_000_000L) return;
                EGL14.eglMakeCurrent(display, wide, wide, context);
                paint(now);
            });
        }

        private void paint(long now) {
            drawn = now;
            GLES20.glViewport(0, 0, w, h);
            GLES20.glUseProgram(program);
            GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(program, "m"), 1, false, turn, 0);
            int p = GLES20.glGetAttribLocation(program, "p"), q = GLES20.glGetAttribLocation(program, "q");
            GLES20.glEnableVertexAttribArray(p);
            GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, corners);
            GLES20.glEnableVertexAttribArray(q);
            GLES20.glVertexAttribPointer(q, 2, GLES20.GL_FLOAT, false, 0, sides);
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texture);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            if (++painted == 40) {
                ByteBuffer dot = ByteBuffer.allocateDirect(4);
                StringBuilder dots = new StringBuilder();
                for (int k = 1; k < 8; k++) {
                    GLES20.glReadPixels(w * k / 8, h / 2, 1, 1, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, dot);
                    dots.append(' ').append(Integer.toHexString(dot.getInt(0) >>> 8));
                }
                android.util.Log.i("studio", w + "x" + h + dots + " error " + GLES20.glGetError());
            }
            if (byHand) {
                give(now);
                return;
            }
            EGLExt.eglPresentationTimeANDROID(display, wide, now);
            EGL14.eglSwapBuffers(display, wide);
        }

        /** Hands the dots over. A pen that is still busy with the ones before misses this picture. */
        private void give(long now) {
            Integer k = free.poll();
            if (k == null) return;
            dots.clear();
            GLES20.glReadPixels(0, 0, w, h, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, dots);
            dots.get(rgba);
            yuv(rgba, w, h, light, blue, red);
            Image to = pen.getInputImage(k);
            if (to == null) throw new IllegalStateException("image");
            Image.Plane[] p = to.getPlanes();
            lay(light, w, h, p[0].getBuffer(), p[0].getRowStride(), p[0].getPixelStride());
            lay(blue, w / 2, h / 2, p[1].getBuffer(), p[1].getRowStride(), p[1].getPixelStride());
            lay(red, w / 2, h / 2, p[2].getBuffer(), p[2].getRowStride(), p[2].getPixelStride());
            pen.queueInputBuffer(k, 0, w * h * 3 / 2, now / 1000, 0);
        }

        /** The next picture stands alone. */
        void key() {
            run(() -> {
                if (pen == null) return;
                android.os.Bundle ask = new android.os.Bundle();
                ask.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0);
                pen.setParameters(ask);
            });
        }

        private interface Job {
            void go() throws IOException;
        }

        private void run(Job job) {
            hand.post(() -> {
                try {
                    job.go();
                } catch (IOException | RuntimeException e) {
                    lost.take("paint");
                }
            });
        }

        void close() {
            hand.post(() -> {
                if (film != null) film.setOnFrameAvailableListener(null);
                if (pen != null) try {
                    pen.stop();
                } catch (IllegalStateException never) {
                    // It had not begun.
                }
                if (pen != null) pen.release();
                pen = null;
                if (display != EGL14.EGL_NO_DISPLAY) {
                    EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
                    if (wide != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, wide);
                    if (small != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, small);
                    if (context != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(display, context);
                }
                wide = EGL14.EGL_NO_SURFACE;
                if (paper != null) paper.release();
                if (door != null) door.release();
                if (film != null) film.release();
                film = null;
                thread.quitSafely();
            });
        }
    }

    private static FloatBuffer floats(float... all) {
        FloatBuffer b = ByteBuffer.allocateDirect(all.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        b.put(all).position(0);
        return b;
    }
}
