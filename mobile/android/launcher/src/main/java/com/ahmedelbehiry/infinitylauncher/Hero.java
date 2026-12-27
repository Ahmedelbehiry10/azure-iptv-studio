package com.ahmedelbehiry.infinitylauncher;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.view.View;

/** The display over the whole width. It has no edge: its picture melts into the page, where the words stand. */
final class Hero extends View {
    /** A picture with a small soft one of itself, for those that are taller than they are wide. */
    static final class Pic {
        final Bitmap whole, soft;

        Pic(Bitmap b) {
            whole = b;
            soft = b.getHeight() <= b.getWidth() ? null : Bitmap.createScaledBitmap(Bitmap.createScaledBitmap(b, 28, 42, true), 280, 420, true);
        }
    }

    private final Paint ink = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), veil = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG), ground = new Paint(Paint.DITHER_FLAG);
    private final Look look;
    private final float u;
    private final boolean rtl;
    private Object now, was;
    private int tintNow, tintWas;
    private float part = 1;
    private ValueAnimator going;
    private Bitmap melt;
    private boolean moves;
    private long from, stood;

    Hero(Context app, Look look, float u, boolean rtl) {
        super(app);
        this.look = look;
        this.u = u;
        this.rtl = rtl;
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void run(boolean on) {
        if (on && !moves) from = System.nanoTime() - stood;
        moves = on;
        if (on) invalidate();
    }

    /** A Pic is a film and fills the display. A Drawable is the sign of an app, and stands on a ground of its own colour. */
    void show(Object picture) {
        if (picture == now) return;
        was = now;
        tintWas = tintNow;
        now = picture;
        tintNow = picture instanceof Drawable ? tint((Drawable) picture) : look.night;
        if (going != null) going.cancel();
        going = ValueAnimator.ofFloat(0, 1).setDuration(480);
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

    private void cover(Canvas c, Bitmap b, float bias) {
        int w = getWidth(), h = getHeight();
        float scale = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight());
        int cw = Math.min(b.getWidth(), Math.round(w / scale)), ch = Math.min(b.getHeight(), Math.round(h / scale)), x = (b.getWidth() - cw) / 2, y = Math.round((b.getHeight() - ch) * bias);
        c.drawBitmap(b, new Rect(x, y, x + cw, y + ch), new Rect(0, 0, w, h), ink);
    }

    private void paint(Canvas c, Object p, int tint, float much, float t) {
        int w = getWidth(), h = getHeight(), alpha = Math.round(much * 255);
        ink.setAlpha(alpha);
        ink.setShader(null);
        if (p instanceof Pic) {
            Pic pic = (Pic) p;
            float grown = 1.03f + 0.03f * (float) Math.sin(t * 0.12f);
            c.save();
            c.scale(grown, grown, w * 0.4f, h * 0.4f);
            cover(c, pic.soft == null ? pic.whole : pic.soft, 0.3f);
            c.restore();
            if (pic.soft == null) return;
            // An upright poster is shown whole, on its own colours.
            float ph = 452 * u, pw = ph * pic.whole.getWidth() / pic.whole.getHeight(), x = rtl ? 250 * u : w - 250 * u - pw, y = (136 + 5 * (float) Math.sin(t * 0.5f)) * u;
            BitmapShader s = new BitmapShader(pic.whole, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.setScale(pw / pic.whole.getWidth(), ph / pic.whole.getHeight());
            m.postTranslate(x, y);
            s.setLocalMatrix(m);
            ink.setShader(s);
            c.drawRoundRect(x, y, x + pw, y + ph, look.round * u, look.round * u, ink);
            ink.setShader(null);
        } else if (p instanceof Drawable) {
            Drawable d = (Drawable) p;
            float cx = rtl ? w * 0.27f : w * 0.73f;
            ground.setShader(new RadialGradient(cx, h * 0.34f, w * 0.52f, new int[]{tint, Look.mix(tint, look.night, 0.5f), look.night}, new float[]{0, 0.45f, 1}, Shader.TileMode.CLAMP));
            ground.setAlpha(alpha);
            c.drawRect(0, 0, w, h, ground);
            float dw = Math.max(1, d.getIntrinsicWidth()), dh = Math.max(1, d.getIntrinsicHeight());
            boolean banner = dw > dh * 1.3f;
            float scale = Math.min((banner ? 560 : 260) * u / dw, 320 * u / dh);
            int iw = Math.round(dw * scale), ih = Math.round(dh * scale), x = Math.round(cx - iw / 2f), y = Math.round(h * 0.4f - ih / 2f + 6 * u * (float) Math.sin(t * 0.5f));
            Rect had = d.copyBounds();
            int old = d.getAlpha();
            d.setBounds(x, y, x + iw, y + ih);
            d.setAlpha(alpha);
            c.save();
            Path round = new Path();
            round.addRoundRect(new RectF(x, y, x + iw, y + ih), 24 * u, 24 * u, Path.Direction.CW);
            c.clipPath(round);
            d.draw(c);
            c.restore();
            d.setAlpha(old);
            d.setBounds(had);
        }
    }

    private int night(float much) {
        return look.night & 0xffffff | Math.round(much * 255) << 24;
    }

    /** Laid once into a small picture: one sheet to draw in place of three. */
    private Bitmap melting() {
        int w = 480, h = 216;
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.DITHER_FLAG);
        if (look.pale()) {
            // By day the picture stays whole and bright. Only the words have light behind them.
            p.setShader(new LinearGradient(0, h, 0, 0, new int[]{night(1), night(1), night(0.7f), night(0), night(0)}, new float[]{0, 0.05f, 0.17f, 0.33f, 1}, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, w, h, p);
            RadialGradient lamp = new RadialGradient(0, 0, 1, new int[]{night(0.93f), night(0.93f), night(0.7f), night(0)}, new float[]{0, 0.3f, 0.58f, 1}, Shader.TileMode.CLAMP);
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.setScale(w * 0.54f, h * 0.74f);
            m.postTranslate(rtl ? w * 0.92f : w * 0.08f, h * 0.36f);
            lamp.setLocalMatrix(m);
            p.setShader(lamp);
            c.drawRect(0, 0, w, h, p);
            return b;
        }
        p.setShader(new LinearGradient(0, h, 0, 0, new int[]{night(1), night(1), night(0.82f), night(0), night(0)}, new float[]{0, 0.07f, 0.28f, 0.58f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(new LinearGradient(rtl ? w : 0, 0, rtl ? 0 : w, 0, new int[]{night(0.96f), night(0.95f), night(0.74f), night(0), night(0)}, new float[]{0, 0.16f, 0.38f, 0.66f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(new LinearGradient(0, 0, 0, h, new int[]{night(0.92f), night(0.9f), night(0), night(0)}, new float[]{0, 0.07f, 0.25f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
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
        if (was != null) paint(c, was, tintWas, 1, t);
        if (now != null) paint(c, now, tintNow, part, t);
        c.drawBitmap(melt, null, new Rect(0, 0, w, h), veil);
        if (moves) postInvalidateDelayed(33);
    }
}
