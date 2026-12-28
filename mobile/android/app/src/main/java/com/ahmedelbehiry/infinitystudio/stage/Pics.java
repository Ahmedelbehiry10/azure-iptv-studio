package com.ahmedelbehiry.infinitystudio.stage;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffColorFilter;
import android.graphics.RectF;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.LruCache;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.LinkedBlockingDeque;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** The pictures. Each is made as large as it is shown, away from the screen, and the ones that were seen last are kept. */
final class Pics {
    /** Where the bytes of a picture come from. */
    interface Source {
        InputStream open(String address, int wide) throws IOException;
    }

    static final int COVER = 0, FIT = 1, CREST = 2;
    private static final int[] WIDTHS = {96, 160, 240, 320, 480, 640, 960, 1280, 1600};

    /** One picture that is shown somewhere, or is on its way. */
    static final class Shot {
        final String key;
        Bitmap picture;
        boolean failed, passed;
        private final List<Runnable> wait = new ArrayList<>();

        Shot(String key) {
            this.key = key;
        }
    }

    private final Source source;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, Shot> open = new HashMap<>();
    private final LruCache<String, Bitmap> kept;
    /** What was asked for last is made first: it is what the person looks at now. */
    private final ThreadPoolExecutor work = new ThreadPoolExecutor(3, 3, 5, TimeUnit.SECONDS, new LinkedBlockingDeque<Runnable>() {
        @Override
        public boolean offer(Runnable r) {
            return offerFirst(r);
        }
    }, go -> new Thread(() -> {
        // The screen comes first: on a box with four slow cores the pictures must not take its time.
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
        go.run();
    }, "pics"));
    private final java.util.ArrayDeque<Runnable> ready = new java.util.ArrayDeque<>();
    private boolean hands;
    private volatile boolean hurry;

    Pics(Source source) {
        this.source = source;
        long most = Runtime.getRuntime().maxMemory() / 1024;
        kept = new LruCache<String, Bitmap>((int) Math.min(56 << 10, Math.max(12 << 10, most / 5))) {
            @Override
            protected int sizeOf(String key, Bitmap b) {
                return Math.max(1, b.getByteCount() / 1024);
            }
        };
    }

    static int wide(int px) {
        for (int w : WIDTHS) if (w >= px - 8) return w;
        return 1600;
    }

    /** `ear` is called when the picture has come, or when there is none. It is not called for one that is here already. */
    Shot take(String address, int w, int h, int how, boolean day, Runnable ear) {
        String key = how + " " + w + "x" + h + (how == CREST && !day ? " n " : " ") + address;
        Shot s = open.get(key);
        if (s != null && (s.picture != null || s.failed)) return s;
        if (s == null) {
            s = new Shot(key);
            s.picture = kept.get(key);
            open.put(key, s);
            if (s.picture != null) return s;
            begin(s, address, w, h, how, day);
        }
        if (ear != null) synchronized (s.wait) {
            s.wait.add(ear);
        }
        return s;
    }

    private void begin(Shot mine, String address, int w, int h, int how, boolean day) {
        work.execute(() -> {
            Bitmap b = null;
            mine.passed = !wanted(mine);
            if (!mine.passed) try {
                b = make(address, w, h, how, day);
                b.prepareToDraw();
            } catch (IOException | RuntimeException | OutOfMemoryError none) {
                b = null;
            }
            Bitmap got = b;
            main.post(() -> give(() -> {
                // Somebody wants it again, after it was passed over.
                if (mine.passed && wanted(mine)) begin(mine, address, w, h, how, day);
                else came(mine, got);
            }));
        });
    }

    /** Two pictures in one frame, and the others in the next ones. */
    private void give(Runnable one) {
        ready.add(one);
        if (hands) return;
        hands = true;
        android.view.Choreographer.getInstance().postFrameCallback(this::hand);
    }

    private void hand(long now) {
        for (int i = hurry ? 1 : 2; i > 0 && !ready.isEmpty(); i--) ready.poll().run();
        hands = !ready.isEmpty();
        if (hands) android.view.Choreographer.getInstance().postFrameCallback(this::hand);
    }

    /** While the light runs along a row, what comes is given one by one. */
    void hurry(boolean on) {
        hurry = on;
    }

    private static boolean wanted(Shot s) {
        synchronized (s.wait) {
            return !s.wait.isEmpty();
        }
    }

    private void came(Shot s, Bitmap b) {
        List<Runnable> ears;
        synchronized (s.wait) {
            ears = new ArrayList<>(s.wait);
            s.wait.clear();
        }
        open.remove(s.key);
        if (b == null) {
            s.failed = !ears.isEmpty();
        } else {
            s.picture = b;
            kept.put(s.key, b);
        }
        for (Runnable r : ears) r.run();
    }

    void leave(Shot s, Runnable ear) {
        if (s == null) return;
        synchronized (s.wait) {
            s.wait.remove(ear);
        }
    }

    void small() {
        kept.trimToSize(kept.maxSize() / 3);
    }

    void close() {
        work.shutdownNow();
        kept.evictAll();
    }

    void run(Runnable what) {
        work.execute(what);
    }

    Bitmap read(String address, int wide) throws IOException {
        try (InputStream in = address.startsWith("data:") ? new ByteArrayInputStream(Base64.decode(address.substring(address.indexOf(',') + 1), Base64.DEFAULT)) : source.open(address, wide)) {
            if (in == null) throw new IOException("picture");
            Bitmap b = BitmapFactory.decodeStream(in);
            if (b == null) throw new IOException("picture");
            return b;
        }
    }

    private Bitmap make(String address, int w, int h, int how, boolean day) throws IOException {
        Bitmap b = read(address, wide(how == COVER ? w : Math.max(w, h)));
        if (how == COVER) return cover(b, w, h, 0.5f, 0.3f);
        float k = Math.min(w / (float) b.getWidth(), h / (float) b.getHeight()), room = how == CREST ? Math.max(1.5f, h / 60f) : 0;
        k = Math.min(k, how == CREST ? Math.min((w - 2 * room) / b.getWidth(), (h - 2 * room) / b.getHeight()) : 3);
        Bitmap made = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(made);
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
        Bitmap near = half(b, Math.round(b.getWidth() * k));
        RectF to = new RectF(0, 0, b.getWidth() * k, b.getHeight() * k);
        to.offset((w - to.width()) / 2, (h - to.height()) / 2);
        // A dark crest would sink into a dark ground, so a thin line of light goes round it.
        if (how == CREST && !day && near.hasAlpha()) {
            Paint white = new Paint(p);
            white.setColorFilter(new PorterDuffColorFilter(0xffffffff, PorterDuff.Mode.SRC_IN));
            white.setAlpha(150);
            for (int i = 0; i < 8; i++) {
                RectF by = new RectF(to);
                by.offset((float) Math.cos(i * Math.PI / 4) * room, (float) Math.sin(i * Math.PI / 4) * room);
                c.drawBitmap(near, null, by, white);
            }
        }
        c.drawBitmap(near, null, to, p);
        return made;
    }

    /** Halved again and again until it is near its size: nothing is lost between the dots. */
    private static Bitmap half(Bitmap b, int w) {
        while (b.getWidth() > w * 2 && b.getWidth() > 2 && b.getHeight() > 2) b = Bitmap.createScaledBitmap(b, b.getWidth() / 2, b.getHeight() / 2, true);
        return b;
    }

    static Bitmap cover(Bitmap b, int w, int h, float ax, float ay) {
        if (b.getWidth() == w && b.getHeight() == h) return b;
        float k = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight());
        b = half(b, Math.round(b.getWidth() * k));
        k = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight());
        Bitmap made = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        RectF to = new RectF(0, 0, b.getWidth() * k, b.getHeight() * k);
        to.offset((w - to.width()) * ax, (h - to.height()) * ay);
        new Canvas(made).drawBitmap(b, null, to, new Paint(Paint.FILTER_BITMAP_FLAG));
        return made;
    }
}
