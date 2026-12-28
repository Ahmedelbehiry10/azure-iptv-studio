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
    static final int W = 424, H = 252;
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
    private float near;
    private final Look look;

    Match(Context app, Look look, JSONObject it, float u, boolean rtl, Typeface bold, Typeface plain, java.util.function.BiFunction<String, Object[], String> say, java.util.function.LongFunction<String> hour) {
        super(app);
        this.look = look;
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
        hsv[2] = Math.max(0.55f, hsv[2]);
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
        pen.setTextSize(Look.size(size));
        pen.setColor(colour);
        pen.setTextAlign(to);
        c.drawText(TextUtils.ellipsize(s, pen, most, TextUtils.TruncateAt.END).toString(), x, y, pen);
    }

    /** The club's colour behind its crest, faint enough for the words. */
    private void glow(Canvas c, float x, float y, float r, int colour, float much) {
        int full = colour & 0xffffff | Math.round(255 * much) << 24;
        light.setShader(new RadialGradient(x, y, r, new int[]{full, colour & 0xffffff | Math.round(115 * much) << 24, colour & 0xffffff}, new float[]{0, 0.5f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, W, H, light);
    }

    @Override
    protected void onDraw(Canvas c) {
        float t = runs ? (System.currentTimeMillis() % 3600000) / 1000f : 0;
        boolean live = live(), lit = getParent() instanceof View && ((View) getParent()).getParent() instanceof View && ((View) ((View) getParent()).getParent()).isFocused();
        near += ((lit ? 1 : 0) - near) * 0.28f;
        boolean walks = Math.abs((lit ? 1 : 0) - near) > 0.01f;
        c.save();
        c.scale(u, u);
        c.drawColor(look.field);
        // The first club stands where reading begins.
        float x0 = rtl ? W - 78 : 78, x1 = W - x0, much = (look.pale() ? 0.26f : 0.44f) + 0.1f * near;
        glow(c, x0, 122, 170, tints[0], much);
        glow(c, x1, 122, 170, tints[1], much);
        float start = rtl ? W - 24 : 24, end = W - start;
        Paint.Align first = rtl ? Paint.Align.RIGHT : Paint.Align.LEFT, last = rtl ? Paint.Align.LEFT : Paint.Align.RIGHT;
        write(c, it.optString("c"), start, 45, 20, plain, look.pale() ? look.text : look.soft, 230, first);
        String state = state();
        if (live) {
            pen.setTypeface(bold);
            pen.setTextSize(20);
            float w = pen.measureText(state) + 44, l = rtl ? end : end - w, beat = runs ? 0.62f + 0.38f * (float) Math.sin(t * 4.4f) : 1;
            pen.setShader(null);
            pen.setColor(0xffd0202e);
            c.drawRoundRect(l, 20, l + w, 54, 17, 17, pen);
            pen.setColor(0xffffff | Math.round(255 * beat) << 24);
            c.drawCircle(rtl ? l + w - 17 : l + 17, 37, 4.5f, pen);
            write(c, state, rtl ? l + w - 30 : l + 30, 44, 20, bold, 0xffffffff, 160, first);
        } else write(c, "over".equals(it.optString("s")) ? state : hour.apply(it.optLong("at")).startsWith("+") ? say.apply("tomorrow", new Object[0]) : say.apply("today", new Object[0]), end, 45, 20, plain, look.pale() ? look.text : look.soft, 130, last);
        for (int i = 0; i < 2; i++) {
            float x = i == 0 ? x0 : x1, y = 128, size = 96 * (1 + 0.12f * near);
            if (crests[i] != null) {
                float most = Math.max(crests[i].getWidth(), crests[i].getHeight()), w = size * crests[i].getWidth() / most, h = size * crests[i].getHeight() / most;
                pen.setColor(0xffffffff);
                c.drawBitmap(crests[i], null, new RectF(x - w / 2, y - h / 2, x + w / 2, y + h / 2), pen);
            } else {
                c.save();
                c.translate(x, y);
                c.scale(size / 104, size / 104);
                pen.setShader(null);
                pen.setColor(tints[i]);
                c.drawPath(shield, pen);
                c.restore();
                String n = side(i, "n").replaceFirst("^ال", "");
                write(c, n.isEmpty() ? "" : n.substring(0, 1), x, y + 13, 38, bold, 0xffffffff, 90, Paint.Align.CENTER);
            }
            // A long name stands at the edge and has half of the card.
            String club = side(i, "n");
            pen.setTypeface(bold);
            pen.setTextSize(23);
            if (pen.measureText(club) <= 146) write(c, club, x, 220, 23, bold, look.text, 146, Paint.Align.CENTER);
            else write(c, club, x < W / 2f ? 18 : W - 18, 220, 20, bold, look.text, 188, x < W / 2f ? Paint.Align.LEFT : Paint.Align.RIGHT);
        }
        float since = (System.currentTimeMillis() - goal) / 1000f;
        JSONArray p = it.optJSONArray("p");
        if (p != null && !"soon".equals(it.optString("s"))) {
            // A new goal falls into its place once the card has told of it.
            float fall = goal == 0 ? 1 : Math.max(0, Math.min(1, (since - 3.4f) / 0.5f)), grown = 1 + 0.35f * (float) Math.sin(fall * Math.PI);
            for (int i = 0; i < 2; i++) {
                float x = W / 2f + (rtl == (i == 0) ? 34 : -34);
                c.save();
                c.scale(grown, grown, x, 128);
                write(c, String.valueOf(p.optInt(i)), x, 146, 50, bold, look.text, 80, Paint.Align.CENTER);
                c.restore();
            }
            write(c, ":", W / 2f, 142, 40, plain, look.text & 0xffffff | 0x66000000, 40, Paint.Align.CENTER);
        } else {
            write(c, hour.apply(it.optLong("at")).replace("+", ""), W / 2f, 130, 32, bold, look.text, 160, Paint.Align.CENTER);
            write(c, state, W / 2f, 160, 20, plain, look.pale() ? look.text : look.soft, 150, Paint.Align.CENTER);
        }
        if (since < 4) {
            float in = Math.min(1, since / 0.45f), out = Math.max(0, (since - 3.4f) / 0.6f);
            in = 1 - (1 - in) * (1 - in);
            c.save();
            if (rtl) c.clipRect(W - W * in, 0, W - W * out, H);
            else c.clipRect(W * out, 0, W * in, H);
            c.drawColor(look.gold);
            write(c, say.apply("goal", new Object[0]), W / 2f, H / 2f + 26, 72, bold, 0xff1b1306, W, Paint.Align.CENTER);
            c.restore();
        }
        c.restore();
        if (walks || since < 5) postInvalidateOnAnimation();
        else if (runs) postInvalidateDelayed(live || lit ? 40 : 160);
    }
}
