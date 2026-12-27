package com.ahmedelbehiry.infinitylauncher;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;

/** The screen of the room. It shows the film that goes on, or the app that is looked at, and passes softly from one to the next. */
final class Screen extends View {
    private final Paint ink = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), shade = new Paint();
    private final TextPaint big = new TextPaint(Paint.ANTI_ALIAS_FLAG), low = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private Object now, was;
    private String title = "", under = "";
    private float at, part = 1, u = 1;
    private Look look = Look.of("");
    private ValueAnimator going;

    Screen(Context app) {
        super(app);
    }

    void dress(Look look, float u, android.graphics.Typeface bold, android.graphics.Typeface plain) {
        this.look = look;
        this.u = u;
        big.setTypeface(bold);
        big.setTextSize(44 * u);
        big.setColor(0xfffbf4e8);
        low.setTypeface(plain);
        low.setTextSize(27 * u);
        low.setColor(0xdcfbf4e8);
        shade.setShader(null);
        float r = Math.max(0, look.round - 6) * u;
        setClipToOutline(true);
        setOutlineProvider(new android.view.ViewOutlineProvider() {
            @Override
            public void getOutline(View v, android.graphics.Outline o) {
                o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), r);
            }
        });
        invalidate();
    }

    /** A Bitmap is a film and fills the screen, a Drawable is the sign of an app and stands in its middle. */
    void show(Object picture, String title, String under, float at) {
        this.title = title;
        this.under = under;
        this.at = at;
        setContentDescription(title + ". " + under);
        if (picture != now) {
            was = now;
            now = picture;
            if (going != null) going.cancel();
            going = ValueAnimator.ofFloat(0, 1).setDuration(420);
            going.addUpdateListener(a -> {
                part = (float) a.getAnimatedValue();
                if (part >= 1) was = null;
                invalidate();
            });
            going.start();
        }
        invalidate();
    }

    private void paint(Canvas c, Object p, float much) {
        int w = getWidth(), h = getHeight();
        ink.setAlpha(Math.round(much * 255));
        if (p instanceof Bitmap) {
            Bitmap b = (Bitmap) p;
            float scale = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight()) * (1.05f - 0.05f * much);
            int cw = Math.min(b.getWidth(), Math.round(w / scale)), ch = Math.min(b.getHeight(), Math.round(h / scale)), x = (b.getWidth() - cw) / 2, y = Math.round((b.getHeight() - ch) * 0.28f);
            c.drawBitmap(b, new Rect(x, y, x + cw, y + ch), new Rect(0, 0, w, h), ink);
        } else if (p instanceof Drawable) {
            Drawable d = (Drawable) p;
            float dw = Math.max(1, d.getIntrinsicWidth()), dh = Math.max(1, d.getIntrinsicHeight()), scale = Math.min(w * 0.56f / dw, h * 0.5f / dh);
            int iw = Math.round(dw * scale), ih = Math.round(dh * scale), x = (w - iw) / 2, y = Math.round(h * 0.42f - ih / 2f);
            Rect had = d.copyBounds();
            int alpha = d.getAlpha();
            d.setBounds(x, y, x + iw, y + ih);
            d.setAlpha(Math.round(much * 255));
            c.save();
            Path round = new Path();
            round.addRoundRect(new RectF(x, y, x + iw, y + ih), 18 * u, 18 * u, Path.Direction.CW);
            c.clipPath(round);
            d.draw(c);
            c.restore();
            d.setAlpha(alpha);
            d.setBounds(had);
        }
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        c.drawColor(0xff0a0909);
        if (was != null) paint(c, was, 1 - part);
        if (now != null) paint(c, now, part);
        if (title.isEmpty()) return;
        if (shade.getShader() == null) shade.setShader(new LinearGradient(0, h * 0.5f, 0, h, 0, 0xe0000000, Shader.TileMode.CLAMP));
        c.drawRect(0, h * 0.5f, w, h, shade);
        boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
        float side = 40 * u, room = w - side * 2, low1 = h - (under.isEmpty() ? 40 : 84) * u;
        for (int k = 0; k < 2; k++) {
            TextPaint pen = k == 0 ? big : low;
            String text = TextUtils.ellipsize(k == 0 ? title : under, pen, room, TextUtils.TruncateAt.END).toString();
            if (!text.isEmpty()) c.drawText(text, rtl ? w - side - pen.measureText(text) : side, k == 0 ? low1 : h - 38 * u, pen);
        }
        if (at > 0) {
            ink.setColor(0x44ffffff);
            c.drawRect(0, h - 6 * u, w, h, ink);
            ink.setColor(look.accent);
            float to = w * Math.min(1, at);
            c.drawRect(rtl ? w - to : 0, h - 6 * u, rtl ? w : to, h, ink);
            ink.setColor(0xff000000);
        }
    }
}
