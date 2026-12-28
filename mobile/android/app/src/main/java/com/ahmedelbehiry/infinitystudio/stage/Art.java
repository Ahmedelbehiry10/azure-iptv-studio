package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;

import java.io.IOException;

/** The large picture behind the words. By night it goes into the black round it, by day it is a card with an edge. All of that is painted into it once, so that nothing is mixed while it moves. */
final class Art extends ViewGroup {
    private static final class Plate extends View {
        Bitmap picture;

        Plate(Context c) {
            super(c);
        }

        @Override
        public boolean hasOverlappingRendering() {
            return false;
        }

        @Override
        protected void onDraw(Canvas c) {
            if (picture != null) c.drawBitmap(picture, null, new RectF(0, 0, getWidth(), getHeight()), new Paint(Paint.FILTER_BITMAP_FLAG));
        }
    }

    private final Stage stage;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Plate front, back;
    private String shown = "";
    private int turn;

    Art(Context c, Stage stage) {
        super(c);
        this.stage = stage;
        addView(back = new Plate(c));
        addView(front = new Plate(c));
        front.setAlpha(0);
        back.setAlpha(0);
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
    }

    @Override
    public boolean hasOverlappingRendering() {
        return false;
    }

    void show(String address, String how) {
        String key = address + how + stage.skin.day + stage.rtl;
        if (shown.equals(key)) return;
        shown = key;
        int mine = ++turn;
        if (address.isEmpty()) {
            fade(front, 0);
            fade(back, 0);
            return;
        }
        Skin skin = stage.skin;
        float u = stage.u;
        boolean rtl = stage.rtl;
        stage.pics.run(() -> {
            if (mine != turn) return;
            Bitmap made = null;
            try {
                made = paint(stage.pics.read(address, 1280), skin, u, rtl, how.equals("low"));
                made.prepareToDraw();
            } catch (IOException | RuntimeException | OutOfMemoryError none) {
                // The page stands well without it.
            }
            Bitmap got = made;
            main.post(() -> {
                if (mine != turn) return;
                if (got == null) {
                    fade(front, 0);
                    fade(back, 0);
                } else came(got, skin);
            });
        });
    }

    private void came(Bitmap b, Skin skin) {
        Plate next = back;
        back = front;
        front = next;
        next.picture = b;
        int w = Math.round((skin.day ? 848 : 1296) * stage.u), h = Math.round((skin.day ? 464 : 768) * stage.u), end = Math.round(skin.day ? 96 * stage.u : 0), y = Math.round(skin.day ? 165 * stage.u : 0);
        int x = stage.rtl ? end : Math.round(stage.wide) - end - w;
        next.layout(x, y, x + w, y + h);
        next.animate().cancel();
        next.setAlpha(0);
        next.bringToFront();
        next.invalidate();
        // The new picture comes over the one before it, which stays whole until it is covered: only one of the two is mixed, and nothing turns dark between them.
        Plate old = back;
        old.animate().cancel();
        if (old.picture != null) old.setAlpha(1);
        next.animate().alpha(1).setDuration(300).setInterpolator(new DecelerateInterpolator()).withEndAction(() -> {
            if (old != front) {
                old.setAlpha(0);
                old.picture = null;
            }
        }).start();
    }

    private static void fade(View v, float to) {
        v.animate().alpha(to).setDuration(to > 0 ? 330 : 280).setInterpolator(new DecelerateInterpolator()).start();
    }

    private static Bitmap paint(Bitmap b, Skin skin, float u, boolean rtl, boolean low) {
        int w = Math.round((skin.day ? 848 : 1296) * u), h = Math.round((skin.day ? 464 : 768) * u);
        Bitmap whole;
        boolean sharp = b.getWidth() > b.getHeight() && b.getWidth() * 1.7f >= w;
        if (sharp) whole = Pics.cover(b, w, h, 0.5f, 0.25f);
        else {
            // A small picture is not blown up: it stands at a size at which it is clear, before its own colours.
            Bitmap dot = Bitmap.createScaledBitmap(b, 12, 8, true);
            dot = Bitmap.createScaledBitmap(dot, 96, 64, true);
            whole = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(whole);
            Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
            c.drawBitmap(dot, null, new RectF(0, 0, w, h), p);
            c.drawColor(0x66000000);
            float k = Math.min(1.7f * u, Math.min(h * (skin.day ? 0.86f : 0.72f) / b.getHeight(), w * 0.7f / b.getWidth())), pw = b.getWidth() * k, ph = b.getHeight() * k;
            float mid = skin.day ? w / 2f : rtl ? w * 0.4f : w * 0.6f, top = skin.day ? (h - ph) / 2 : h * 0.17f;
            Bitmap near = Pics.cover(b, Math.max(1, Math.round(pw)), Math.max(1, Math.round(ph)), 0.5f, 0.5f);
            BitmapShader s = new BitmapShader(near, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.setTranslate(mid - pw / 2, top);
            s.setLocalMatrix(m);
            p.setShader(s);
            c.drawRoundRect(mid - pw / 2, top, mid + pw / 2, top + ph, 18 * u, 18 * u, p);
        }
        Bitmap made = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(made);
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
        if (skin.day) {
            p.setShader(new BitmapShader(whole, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            c.drawRoundRect(0, 0, w, h, 26 * u, 26 * u, p);
            return made;
        }
        c.drawBitmap(whole, 0, 0, p);
        if (low) c.drawColor(0x99000000);
        int bg = skin.bg, clear = bg & 0xffffff;
        int[] soft = {bg, (bg & 0xffffff) | 0xb0000000, (bg & 0xffffff) | 0x48000000, clear};
        float from = rtl ? w : 0, to = rtl ? w * 0.42f : w * 0.58f;
        p.setShader(new LinearGradient(from, 0, to, 0, soft, new float[]{0, 0.35f, 0.7f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(new LinearGradient(0, h, 0, h * 0.42f, soft, new float[]{0, 0.35f, 0.7f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(new LinearGradient(0, 0, 0, h * 0.24f, (bg & 0xffffff) | 0x90000000, clear, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h * 0.24f, p);
        made.setHasAlpha(false);
        return made;
    }
}
