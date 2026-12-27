package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.view.View;

/** The assistant: a ball of gold with light that runs round it. Its threads of light move with the voice of whoever speaks. It leans to what is pointed at, breathes while it waits, hurries while it thinks, and sends out rings when it has done something. */
final class Orb extends View {
    private final Paint rim = new Paint(Paint.ANTI_ALIAS_FLAG), heart = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.DITHER_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final boolean moves, rings;
    static final int REST = 0, HEARS = 1, SPEAKS = 2;
    private final android.graphics.Path thread = new android.graphics.Path();
    private int does;
    private float loud, felt, high, flow;
    private long rung;
    private boolean thinks;
    private long at = System.nanoTime(), told;
    private int waves;
    private float turned, small = 1;

    /** `rings` leaves room round the ball for its light and its waves. */
    Orb(Context app, boolean moves, boolean rings) {
        super(app);
        this.moves = moves;
        this.rings = rings;
        ring.setStyle(Paint.Style.STROKE);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        float r = w / 2f, own = own();
        rim.setShader(new SweepGradient(r, r, new int[]{0xfff7dc94, 0xffc98d2b, 0xfffff3cf, 0xffb87a1e, 0xfff7dc94}, null));
        heart.setShader(new RadialGradient(r - own * 0.32f, r - own * 0.44f, own * 1.5f, new int[]{0xfffffaf0, 0xfffffaf0, 0xfff3cf7c, 0xffb9801f, 0xff5a3a0b}, new float[]{0, 0.06f, 0.26f, 0.64f, 1}, Shader.TileMode.CLAMP));
        glow.setShader(new RadialGradient(r, r, r, new int[]{0x8ce2b34a, 0x5ae2b34a, 0x00e2b34a}, new float[]{0, 0.55f, 1}, Shader.TileMode.CLAMP));
        ring.setStrokeWidth(Math.max(2, w * 0.006f));
    }

    private float own() {
        return getWidth() / 2f * (rings ? 0.56f : 0.96f);
    }

    /** Whether it hears somebody, speaks, or neither. */
    void does(int what) {
        does = what;
        thinks = false;
        if (what == REST) loud = 0;
        invalidate();
    }

    /** How loud this moment of the speech is, from nothing to one. */
    void level(float much) {
        loud = moves ? much : 0;
        // Each strong word of its own sends a ring out.
        long now = System.nanoTime();
        if (does == SPEAKS && much > 0.45f && now - rung > 420_000_000L) {
            rung = now;
            wave(1);
        }
        invalidate();
    }

    /** Three threads of light round the ball. They lie still in silence and swing with the voice. */
    private void threads(Canvas c, float r, float own) {
        if (high < 0.02f) return;
        for (int k = 0; k < 3; k++) {
            thread.rewind();
            float base = own * (1.09f + k * 0.07f), swing = (r - own) * (0.10f + 0.62f * felt) * (1 - k * 0.2f) * high;
            for (int i = 0; i <= 120; i++) {
                double a = Math.PI * 2 * i / 120;
                double by = Math.sin(a * (5 + k) + flow * (1.6 + k * 0.5)) * 0.5 + Math.sin(a * (8 - k) - flow * (2.3 - k * 0.3)) * 0.32 + Math.sin(a * 3 + flow) * 0.18;
                float far = Math.min(r - 3, base + swing * (float) (0.35 + by * 0.65)), x = r + far * (float) Math.cos(a), y = r + far * (float) Math.sin(a);
                if (i == 0) thread.moveTo(x, y);
                else thread.lineTo(x, y);
            }
            thread.close();
            ring.setColor((Math.round(high * (230 - k * 65)) << 24) | (does == HEARS ? 0xf6dc9a : 0xe2b34a));
            c.drawPath(thread, ring);
        }
    }

    void think(boolean on) {
        thinks = on;
        if (on) does = REST;
        invalidate();
    }

    /** One wave says that it saw, three that it did. */
    void wave(int n) {
        waves = n;
        told = System.nanoTime();
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        long now = System.nanoTime();
        float past = Math.min(0.1f, (now - at) / 1e9f), r = getWidth() / 2f, own = own();
        at = now;
        boolean lit = getParent() instanceof View && ((View) getParent()).getParent() instanceof View && ((View) ((View) getParent()).getParent()).isFocused();
        if (moves) turned += past * (thinks ? 400 : lit ? 150 : 40 + 260 * felt);
        // It rises at once with a word and falls softly after it.
        felt += (loud - felt) * Math.min(1, past * (loud > felt ? 26 : 9));
        high += ((does == REST ? 0 : 1) - high) * Math.min(1, past * 7);
        flow += past * (1.4f + 5 * felt);
        float want = thinks ? 0.88f : 1 + (moves && rings ? 0.02f * (float) Math.sin(now / 1e9f * 1.8f) : 0) + 0.13f * felt;
        small += (want - small) * Math.min(1, past * 9);
        if (rings) {
            glow.setAlpha(Math.round(150 + 105 * felt));
            c.drawCircle(r, r, r, glow);
            threads(c, r, own);
        }
        float since = (now - told) / 1e9f;
        for (int i = 0; i < waves; i++) {
            float p = (since - i * 0.14f) / 0.9f;
            if (p <= 0 || p >= 1) continue;
            ring.setColor((Math.round((1 - p) * 200) << 24) | 0xe2b34a);
            c.drawCircle(r, r, own + (r - own) * (1 - (1 - p) * (1 - p)), ring);
        }
        c.save();
        c.scale(small, small, r, r);
        c.save();
        c.rotate(turned % 360, r, r);
        c.drawCircle(r, r, own, rim);
        c.restore();
        c.drawCircle(r, r, own * 0.955f, heart);
        c.restore();
        if (moves && getVisibility() == VISIBLE && (rings || lit) || since < 1.4f) postInvalidateDelayed(rings ? 16 : 33);
        else if (moves) postInvalidateDelayed(120);
    }
}
