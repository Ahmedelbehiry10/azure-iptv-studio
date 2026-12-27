package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONObject;

/** A match that lives: the colours of the two clubs move behind their crests, the minute counts, and a goal sweeps over the card. */
final class Match extends View {
    static final int W = 556, H = 264;
    /** The light of a club whose crest has not come. */
    private static final int[] NONE = {0xff8a6a2c, 0xff3f5a78};
    private final TextPaint pen = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
    private final Paint light = new Paint(Paint.DITHER_FLAG);
    private final Typeface bold, plain;
    private final float u;
    private final boolean rtl;
    private final java.util.function.BiFunction<String, Object[], String> say;
    private final java.util.function.LongFunction<String> hour;
    private final Bitmap[] crests = new Bitmap[2];
    private final int[] tints = NONE.clone();
    private final Path shield = new Path();
    JSONObject it;
    private long goal;
    private boolean runs;

    Match(Context app, JSONObject it, float u, boolean rtl, Typeface bold, Typeface plain, java.util.function.BiFunction<String, Object[], String> say, java.util.function.LongFunction<String> hour) {
        super(app);
        this.it = it;
        this.u = u;
        this.rtl = rtl;
        this.bold = bold;
        this.plain = plain;
        this.say = say;
        this.hour = hour;
        shield.moveTo(0, -50);
        shield.cubicTo(18, -40, 34, -38, 42, -38);
        shield.lineTo(42, 4);
        shield.cubicTo(42, 30, 18, 44, 0, 52);
        shield.cubicTo(-18, 44, -42, 30, -42, 4);
        shield.lineTo(-42, -38);
        shield.cubicTo(-34, -38, -18, -40, 0, -50);
        shield.close();
    }

    void run(boolean on) {
        runs = on;
        invalidate();
    }

    boolean live() {
        return "live".equals(it.optString("s"));
    }

    void crest(int which, Bitmap b) {
        crests[which] = b;
        int c = Hero.tint(b);
        float[] hsv = new float[3];
        Color.colorToHSV(c, hsv);
        // Dark enough for the white words, and never without a colour.
        hsv[2] = Math.min(0.62f, Math.max(0.34f, hsv[2]));
        tints[which] = Color.HSVToColor(hsv);
        invalidate();
    }

    static int goals(JSONObject m) {
        JSONArray p = m.optJSONArray("p");
        return p == null ? -1 : p.optInt(0) + p.optInt(1);
    }

    /** What is known now. A goal since the last time is shown. */
    void tell(JSONObject now) {
        int had = goals(it), has = goals(now);
        if (had >= 0 && has > had) goal = System.currentTimeMillis();
        it = now;
        setContentDescription(spoken());
        invalidate();
    }

    private String side(int which, String what) {
        JSONObject x = it.optJSONObject(which == 0 ? "h" : "a");
        return x == null ? "" : x.optString(what);
    }

    String spoken() {
        JSONArray p = it.optJSONArray("p");
        return it.optString("c") + ", " + side(0, "n") + (p == null ? " - " : " " + p.optInt(0) + " - " + p.optInt(1) + " ") + side(1, "n") + ", " + state();
    }

    private String state() {
        String s = it.optString("s");
        if ("live".equals(s)) return it.optInt("m") > 0 ? say.apply("live-at", new Object[]{it.optInt("m")}) : say.apply("live-now", new Object[0]);
        if ("over".equals(s)) return say.apply("over", new Object[0]);
        long left = (it.optLong("at") - System.currentTimeMillis()) / 60000;
        if (left <= 0) return say.apply("soon", new Object[0]);
        return left < 60 ? say.apply("in-min", new Object[]{left}) : say.apply("in-hour", new Object[]{left / 60, left % 60});
    }

    private void write(Canvas c, String s, float x, float y, float size, Typeface face, int colour, float most, Paint.Align to) {
        pen.setShader(null);
        pen.setTypeface(face);
        pen.setTextSize(size);
        pen.setColor(colour);
        pen.setTextAlign(to);
        c.drawText(TextUtils.ellipsize(s, pen, most, TextUtils.TruncateAt.END).toString(), x, y, pen);
    }

    private void glow(Canvas c, float x, float y, float r, int colour) {
        light.setShader(new RadialGradient(x, y, r, new int[]{colour, colour & 0xffffff | 0x99000000, colour & 0xffffff}, new float[]{0, 0.42f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, W, H, light);
    }

    @Override
    protected void onDraw(Canvas c) {
        float t = runs ? (System.currentTimeMillis() % 3600000) / 1000f : 0;
        boolean live = live();
        c.save();
        c.scale(u, u);
        c.drawColor(0xff14110c);
        // The first club stands where reading begins.
        float x0 = rtl ? W - 116 : 116, x1 = W - x0, sway = 26 * (float) Math.sin(t * 0.7f);
        glow(c, x0 + sway, 130 + 14 * (float) Math.cos(t * 0.5f), 330, tints[0]);
        glow(c, x1 + sway, 130 - 14 * (float) Math.cos(t * 0.5f), 330, tints[1]);
        c.drawColor(0x33000000);
        float start = rtl ? W - 26 : 26, end = W - start;
        Paint.Align first = rtl ? Paint.Align.RIGHT : Paint.Align.LEFT, last = rtl ? Paint.Align.LEFT : Paint.Align.RIGHT;
        write(c, it.optString("c"), start, 42, 22, plain, 0xf0ffffff, 270, first);
        String state = state();
        if (live) {
            write(c, state, end, 42, 22, bold, 0xffffffff, 200, last);
            float w = pen.measureText(state), beat = runs ? 0.5f + 0.5f * (float) Math.sin(t * 4) : 1;
            pen.setColor(0xffff5a4d);
            c.drawCircle(end + (rtl ? 1 : -1) * (w + 18), 34, 6 + 1.5f * beat, pen);
        } else write(c, "over".equals(it.optString("s")) ? state : hour.apply(it.optLong("at")).startsWith("+") ? say.apply("tomorrow", new Object[0]) : say.apply("today", new Object[0]), end, 42, 22, plain, 0xe6ffffff, 200, last);
        for (int i = 0; i < 2; i++) {
            float x = i == 0 ? x0 : x1, y = 124 + (runs ? 3 * (float) Math.sin(t * 1.1f + i * 2) : 0);
            if (crests[i] != null) {
                float most = Math.max(crests[i].getWidth(), crests[i].getHeight()), w = 104 * crests[i].getWidth() / most, h = 104 * crests[i].getHeight() / most;
                pen.setColor(0xffffffff);
                c.drawBitmap(crests[i], null, new RectF(x - w / 2, y - h / 2, x + w / 2, y + h / 2), pen);
            } else {
                c.save();
                c.translate(x, y);
                pen.setShader(null);
                pen.setColor(0x4dffffff);
                c.drawPath(shield, pen);
                c.restore();
                String n = side(i, "n").replaceFirst("^ال", "");
                write(c, n.isEmpty() ? "" : n.substring(0, 1), x, y + 14, 42, bold, 0xffffffff, 90, Paint.Align.CENTER);
            }
            write(c, side(i, "n"), x, 218, 25, bold, 0xffffffff, 200, Paint.Align.CENTER);
        }
        JSONArray p = it.optJSONArray("p");
        if (p != null && !"soon".equals(it.optString("s"))) {
            write(c, String.valueOf(p.optInt(0)), W / 2f + (rtl ? 46 : -46), 146, 62, bold, 0xffffffff, 90, Paint.Align.CENTER);
            write(c, ":", W / 2f, 140, 40, plain, 0xb3ffffff, 40, Paint.Align.CENTER);
            write(c, String.valueOf(p.optInt(1)), W / 2f + (rtl ? -46 : 46), 146, 62, bold, 0xffffffff, 90, Paint.Align.CENTER);
        } else {
            write(c, hour.apply(it.optLong("at")).replace("+", ""), W / 2f, 126, 40, bold, 0xffffffff, 170, Paint.Align.CENTER);
            write(c, state, W / 2f, 162, 21, plain, 0xe6ffffff, 180, Paint.Align.CENTER);
        }
        if (live && it.optInt("m") > 0) {
            float w = W * Math.min(1, it.optInt("m") / 90f);
            pen.setColor(0xffe3c37f);
            c.drawRect(rtl ? W - w : 0, H - 7, rtl ? W : w, H, pen);
        }
        float since = (System.currentTimeMillis() - goal) / 1000f;
        if (since < 4) {
            float in = Math.min(1, since / 0.45f), out = Math.max(0, (since - 3.4f) / 0.6f);
            in = 1 - (1 - in) * (1 - in);
            c.save();
            if (rtl) c.clipRect(W - W * in, 0, W - W * out, H);
            else c.clipRect(W * out, 0, W * in, H);
            c.drawColor(0xffe3c37f);
            write(c, say.apply("goal", new Object[0]), W / 2f, H / 2f + 30, 84, bold, 0xff1c1406, W, Paint.Align.CENTER);
            c.restore();
        }
        c.restore();
        if (runs || since < 4) postInvalidateDelayed(live || since < 4 ? 33 : 50);
    }
}
