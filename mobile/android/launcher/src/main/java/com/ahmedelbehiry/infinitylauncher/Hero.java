package com.ahmedelbehiry.infinitylauncher;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.BlurMaskFilter;
import android.graphics.Camera;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.view.View;

/** The display over the whole width: the posters of what was begun stand one behind the other, in the light of the one in front. */
final class Hero extends View {
    /** A picture and the light that it gives. Made away from the main line. */
    static final class Pic {
        final Bitmap whole, light;

        Pic(Bitmap b) {
            this(b, true);
        }

        /** Without a light of its own it fills the display as it is. */
        Pic(Bitmap b, boolean lit) {
            whole = b;
            light = lit ? glow(b) : null;
        }

        private static final int W = 160, H = 74;

        private static Bitmap glow(Bitmap b) {
            Bitmap small = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            int ch = Math.min(b.getHeight(), Math.round(b.getWidth() * H / (float) W)), y = Math.round((b.getHeight() - ch) * 0.3f);
            new Canvas(small).drawBitmap(b, new Rect(0, y, b.getWidth(), y + ch), new Rect(0, 0, W, H), new Paint(Paint.FILTER_BITMAP_FLAG));
            int[] a = new int[W * H], c = new int[W * H];
            small.getPixels(a, 0, W, 0, 0, W, H);
            // Three soft passes each way: nothing of the picture is left but its light, so it can be made as large as the screen.
            for (int n = 0; n < 3; n++) {
                soft(a, c, W, H, 7);
                soft(c, a, H, W, 7);
            }
            small.setPixels(a, 0, W, 0, 0, W, H);
            return small;
        }

        /** Along the lines, and laid down turned, so that the second time goes along the columns. */
        private static void soft(int[] from, int[] to, int w, int h, int r) {
            for (int y = 0; y < h; y++) {
                int red = 0, green = 0, blue = 0;
                for (int i = -r; i <= r; i++) {
                    int p = from[y * w + Math.max(0, Math.min(w - 1, i))];
                    red += p >> 16 & 255;
                    green += p >> 8 & 255;
                    blue += p & 255;
                }
                int n = 2 * r + 1;
                for (int x = 0; x < w; x++) {
                    to[x * h + y] = 0xff000000 | red / n << 16 | green / n << 8 | blue / n;
                    int in = from[y * w + Math.min(w - 1, x + r + 1)], out = from[y * w + Math.max(0, x - r)];
                    red += (in >> 16 & 255) - (out >> 16 & 255);
                    green += (in >> 8 & 255) - (out >> 8 & 255);
                    blue += (in & 255) - (out & 255);
                }
            }
        }
    }

    private static final float PW = 340, PH = 500;
    /** How a poster stands at each step: along, down, away, turned, seen, shaded. The first has just left, and the last has not come. */
    private static final float[][] STEPS = {{360, 20, -120, 38, 0, 0}, {0, 0, 0, -7, 1, 0}, {-118, 10, 150, -20, 1, 0.24f}, {-236, 20, 300, -20, 1, 0.48f}, {-330, 28, 430, -20, 0, 0.6f}};
    private final Paint ink = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), back = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG), veil = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG), dark = new Paint(Paint.ANTI_ALIAS_FLAG), edge = new Paint(Paint.ANTI_ALIAS_FLAG), under = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Camera eye = new Camera();
    private final Matrix turned = new Matrix(), fit = new Matrix();
    private final RectF card = new RectF();
    private final Look look;
    private final float u;
    private final boolean rtl;
    private Pic now, was;
    private float part = 1, stands;
    private int count, at;
    private java.util.function.IntFunction<Pic> of = i -> null;
    private ValueAnimator going, turning;
    private Bitmap melt, shade;
    private boolean moves;
    private long from, stood;

    Hero(Context app, Look look, float u, boolean rtl) {
        super(app);
        this.look = look;
        this.u = u;
        this.rtl = rtl;
        ColorMatrix m = new ColorMatrix(), bright = new ColorMatrix();
        m.setSaturation(look.pale() ? 1.1f : 1.25f);
        float l = look.pale() ? 1.12f : 0.72f;
        bright.setScale(l, l, l, 1);
        m.postConcat(bright);
        back.setColorFilter(new ColorMatrixColorFilter(m));
        edge.setStyle(Paint.Style.STROKE);
        edge.setStrokeWidth(1.5f * u);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void run(boolean on) {
        if (on && !moves) from = System.nanoTime() - stood;
        moves = on;
        if (on) invalidate();
    }

    /** How many posters there are, and where each is had. One that has not come is an empty card. */
    void deck(int count, int first, java.util.function.IntFunction<Pic> of) {
        this.count = count;
        this.of = of;
        at = first;
        stands = first;
    }

    /** Brings a poster to the front, by the shorter way round. */
    void turn(int to, boolean soft) {
        if (count == 0) return;
        int by = Math.floorMod(to - at, count);
        if (by > count / 2) by -= count;
        if (by == 0) {
            invalidate();
            return;
        }
        at += by;
        if (turning != null) turning.cancel();
        if (!soft) {
            stands = at;
            invalidate();
            return;
        }
        turning = ValueAnimator.ofFloat(stands, at).setDuration(480);
        turning.setInterpolator(Tile.EASE);
        turning.addUpdateListener(a -> {
            stands = (float) a.getAnimatedValue();
            invalidate();
        });
        turning.start();
    }

    /** The light behind changes softly from one picture to the next. */
    void show(Pic picture) {
        if (picture == now || picture == null) return;
        was = now;
        now = picture;
        if (going != null) going.cancel();
        going = ValueAnimator.ofFloat(0, 1).setDuration(620);
        going.addUpdateListener(a -> {
            part = (float) a.getAnimatedValue();
            if (part >= 1) was = null;
            invalidate();
        });
        going.start();
    }

    /** The colour that most of a sign has. */
    static int tint(Drawable d) {
        Bitmap b = Bitmap.createBitmap(12, 12, Bitmap.Config.ARGB_8888);
        Rect had = d.copyBounds();
        d.setBounds(0, 0, 12, 12);
        d.draw(new Canvas(b));
        d.setBounds(had);
        return tint(b);
    }

    static int tint(Bitmap from) {
        Bitmap b = from.getWidth() == 12 ? from : Bitmap.createScaledBitmap(from, 12, 12, true);
        float r = 0, g = 0, l = 0, n = 0.001f;
        for (int y = 0; y < 12; y++) for (int x = 0; x < 12; x++) {
            int c = b.getPixel(x, y);
            float[] hsv = new float[3];
            Color.colorToHSV(c, hsv);
            float much = Color.alpha(c) / 255f * (0.08f + hsv[1] * hsv[2]);
            r += Color.red(c) * much;
            g += Color.green(c) * much;
            l += Color.blue(c) * much;
            n += much;
        }
        return Color.rgb(Math.min(255, Math.round(r / n)), Math.min(255, Math.round(g / n)), Math.min(255, Math.round(l / n)));
    }

    private void behind(Canvas c, Pic p, float much, float t) {
        int w = getWidth(), h = getHeight();
        Bitmap b = p.light == null ? p.whole : p.light;
        Paint with = p.light == null ? ink : back;
        with.setShader(null);
        with.setAlpha(Math.round(much * 255));
        float grown = 1.04f + 0.03f * (float) Math.sin(t * 0.14f), scale = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight());
        int cw = Math.min(b.getWidth(), Math.round(w / scale)), ch = Math.min(b.getHeight(), Math.round(h / scale)), x = (b.getWidth() - cw) / 2, y = Math.round((b.getHeight() - ch) * 0.3f);
        c.save();
        c.scale(grown, grown, w * 0.4f, h * 0.4f);
        c.drawBitmap(b, new Rect(x, y, x + cw, y + ch), new Rect(0, 0, w, h), with);
        c.restore();
    }

    private void poster(Canvas c, Pic p, float step, float t) {
        int low = Math.max(0, Math.min(STEPS.length - 2, (int) Math.floor(step + 1)));
        float[] a = STEPS[low], b = STEPS[low + 1], s = new float[6];
        float far = Math.max(0, Math.min(1, step + 1 - low));
        for (int i = 0; i < 6; i++) s[i] = a[i] + (b[i] - a[i]) * far;
        int alpha = Math.round(255 * Math.max(0, Math.min(1, s[4])));
        if (alpha < 3) return;
        int way = rtl ? 1 : -1;
        float w = PW * u, h = PH * u, size = 1500 / (1500 + s[2]), cx = rtl ? 470 * u : getWidth() - 470 * u, cy = 392 * u;
        eye.save();
        eye.setLocation(0, 0, -1500 * u / 72f);
        eye.rotateY(way * s[3]);
        eye.getMatrix(turned);
        eye.restore();
        float x = cx + way * s[0] * size * u, y = cy + ((s[1] - 10) * size + (step < 0.5f && step > -0.5f ? 4 * (float) Math.sin(t * 0.6f) : 0)) * u;
        turned.preTranslate(-w / 2, -h / 2);
        turned.postScale(size, size);
        turned.postTranslate(x, y);
        c.save();
        c.concat(turned);
        under.setAlpha(Math.round(alpha * (look.pale() ? 0.42f : 0.8f)));
        c.drawBitmap(shade(), null, new RectF(-w * 0.25f, -h * 0.1f, w * 1.25f, h * 1.24f), under);
        card.set(0, 0, w, h);
        float round = 20 * u;
        if (p == null) {
            dark.setColor(look.field);
            dark.setAlpha(alpha);
            c.drawRoundRect(card, round, round, dark);
        } else {
            BitmapShader sh = new BitmapShader(p.whole, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            float scale = Math.max(w / p.whole.getWidth(), h / p.whole.getHeight());
            fit.setScale(scale, scale);
            fit.postTranslate((w - p.whole.getWidth() * scale) / 2, (h - p.whole.getHeight() * scale) * 0.2f);
            sh.setLocalMatrix(fit);
            ink.setShader(sh);
            ink.setAlpha(alpha);
            c.drawRoundRect(card, round, round, ink);
            ink.setShader(null);
        }
        if (s[5] > 0 && !look.pale()) {
            dark.setColor(0xff000000);
            dark.setAlpha(Math.round(alpha * s[5]));
            c.drawRoundRect(card, round, round, dark);
        }
        card.inset(0.75f * u, 0.75f * u);
        edge.setColor(Color.argb(Math.round(alpha * 0.22f), 255, 255, 255));
        c.drawRoundRect(card, round, round, edge);
        c.restore();
    }

    /** The shadow of a card, laid once. */
    private Bitmap shade() {
        if (shade != null) return shade;
        shade = Bitmap.createBitmap(120, 160, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setMaskFilter(new BlurMaskFilter(13, BlurMaskFilter.Blur.NORMAL));
        p.setColor(look.pale() ? 0xff4b3a1c : 0xff000000);
        new Canvas(shade).drawRoundRect(22, 24, 98, 134, 8, 8, p);
        return shade;
    }

    private int night(float much) {
        return look.night & 0xffffff | Math.round(much * 255) << 24;
    }

    /** Laid once into a small picture: one sheet to draw in place of three. */
    private Bitmap melting() {
        int w = 480, h = 216;
        boolean pale = look.pale();
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.DITHER_FLAG);
        p.setShader(new LinearGradient(0, h, 0, 0, new int[]{night(1), night(1), night(0.62f), night(0), night(0)}, new float[]{0, 0.05f, 0.3f, 0.6f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(new LinearGradient(rtl ? w : 0, 0, rtl ? 0 : w, 0, pale ? new int[]{night(0.95f), night(0.95f), night(0.72f), night(0.12f), night(0.12f)} : new int[]{night(0.92f), night(0.92f), night(0.7f), night(0), night(0)}, new float[]{0, pale ? 0.34f : 0.26f, pale ? 0.54f : 0.48f, pale ? 0.84f : 0.78f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        // The clock and the signs beside it stand up here, and by day a dark picture would swallow them.
        p.setShader(pale ? new LinearGradient(0, 0, 0, h * 0.32f, new int[]{night(0.88f), night(0.84f), night(0)}, new float[]{0, 0.42f, 1}, Shader.TileMode.CLAMP) : new LinearGradient(0, 0, 0, h * 0.22f, night(0.72f), night(0), Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        // The picture goes out into the ground of the page, with the light that lies in it.
        Bitmap floor = look.floor(rtl, 1900);
        Paint in = new Paint(Paint.FILTER_BITMAP_FLAG);
        in.setXfermode(new android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.SRC_IN));
        c.drawBitmap(floor, new Rect(0, 0, floor.getWidth(), Math.round(floor.getHeight() * 880 / 1900f)), new Rect(0, 0, w, h), in);
        floor.recycle();
        return b;
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        if (melt == null) melt = melting();
        long past = moves ? System.nanoTime() - from : stood;
        if (moves) stood = past;
        float t = past / 1e9f;
        // The page does not cut what goes over an edge, so the picture stops here by itself.
        c.clipRect(0, 0, w, h);
        c.drawColor(look.night);
        if (was != null) behind(c, was, 1, t);
        if (now != null) behind(c, now, part, t);
        c.drawBitmap(melt, null, new Rect(0, 0, w, h), veil);
        if (count > 0) {
            // From the farthest to the nearest. With few films the places behind stay empty.
            int base = (int) Math.floor(stands);
            for (int k = Math.min(4, count); k >= 0; k--) {
                float step = base + k - stands;
                if (step >= count - 0.001f && count > 1 || k > 0 && count == 1) continue;
                poster(c, of.apply(Math.floorMod(base + k, count)), step, t);
            }
        }
        if (moves) postInvalidateDelayed(33);
    }
}
