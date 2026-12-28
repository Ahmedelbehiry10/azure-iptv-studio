package com.ahmedelbehiry.glass;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** The assistant: the mark of the app, a line of light in a lens of glass, with a soft glow round it, as it stands on the phone (lens.js). The line swells with the voice of whoever speaks, a light runs along it and hurries while it thinks, and rings go out from it when it speaks or has done something. */
public final class Orb extends View {
    public static final int REST = 0, HEARS = 1, SPEAKS = 2;
    private int light = 0xe8c47c, deepest = 0xa8792a;
    private boolean pale;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), aura = new Paint(Paint.DITHER_FLAG);
    private final boolean moves, big;
    private final Path eight = new Path(), signs = new Path(), piece = new Path(), wave = new Path();
    private final PathMeasure along = new PathMeasure();
    private final Runnable wake = this::wake;
    private Shader body, edge, window;
    private int ink, glint;
    private int does, waves;
    private float loud, felt, high, flow, small = 1, own;
    private boolean thinks;
    private long at = System.nanoTime(), told, rung;

    /** `rings` leaves room round the ball for its light and its waves. */
    public Orb(Context app, boolean moves, boolean rings) {
        super(app);
        this.moves = moves;
        big = rings;
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeCap(Paint.Cap.ROUND);
        line.setStrokeJoin(Paint.Join.ROUND);
        ring.setStyle(Paint.Style.STROKE);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    /** The colour of its light, and a second one that it goes over into. By day the glass is white. */
    public void dye(int one, int two, boolean day) {
        one &= 0xffffff;
        two &= 0xffffff;
        if (one == light && two == deepest && day == pale) return;
        light = one;
        deepest = two;
        pale = day;
        if (getWidth() > 0) onSizeChanged(getWidth(), getHeight(), 0, 0);
        invalidate();
    }

    private static int mix(int a, int b, float much) {
        int out = 0;
        for (int s = 0; s <= 16; s += 8) {
            int x = a >> s & 255, y = b >> s & 255;
            out |= Math.round(x + (y - x) * much) << s;
        }
        return out;
    }

    /** All of it is measured from the middle of the ball. */
    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        float r = own = w * (big ? 0.235f : 0.36f);
        Shader.TileMode end = Shader.TileMode.CLAMP;
        int glow = mix(light, deepest, pale ? 0.35f : 0.25f), warm = mix(light, 0xffffff, 0.3f);
        aura.setShader(new RadialGradient(0, 0, w / 2f, new int[]{0xb0000000 | glow, 0x90000000 | glow, 0x30000000 | glow, glow}, new float[]{0, big ? 0.47f : 0.7f, big ? 0.7f : 0.85f, 1}, end));
        body = pale ? new RadialGradient(0, 0, r, new int[]{0xffffffff, 0xff000000 | mix(0xffffff, deepest, 0.12f), 0xff000000 | mix(0xffffff, light, 0.3f)}, new float[]{0, 0.7f, 1}, end)
                : new RadialGradient(0, 0, r, new int[]{0xff000000 | mix(deepest, 0, 0.5f), 0xff000000 | mix(deepest, 0, 0.72f), 0xff000000 | mix(deepest, 0, 0.8f)}, new float[]{0, 0.62f, 1}, end);
        edge = new RadialGradient(0, 0, r, new int[]{warm, warm, 0x40000000 | warm, 0xb0000000 | warm}, new float[]{0, 0.76f, 0.92f, 1}, end);
        window = new LinearGradient(0, -r * 0.94f, 0, -r * 0.3f, pale ? 0xb0ffffff : 0x46ffffff, 0x00ffffff, end);
        ink = pale ? mix(light, deepest, 0.2f) : mix(light, 0xffffff, 0.35f);
        glint = pale ? mix(light, 0, 0.25f) : 0xffffff;
        eight.rewind();
        for (int k = 0; k <= 96; k++) {
            double s = Math.PI * 2 * k / 96;
            float x = (float) Math.sin(2 * s) * r * 0.314f, y = -(float) Math.cos(s) * r * 0.7f;
            if (k == 0) eight.moveTo(x, y);
            else eight.lineTo(x, y);
        }
        eight.close();
        along.setPath(eight, true);
        // A spark in the upper half, and the sign of a film in the lower one.
        float c = -r * 0.384f, s = r * 0.17f, z = s * 0.13f, m = r * 0.122f;
        signs.rewind();
        signs.moveTo(0, c - s);
        signs.quadTo(z, c - z, s, c);
        signs.quadTo(z, c + z, 0, c + s);
        signs.quadTo(-z, c + z, -s, c);
        signs.quadTo(-z, c - z, 0, c - s);
        signs.close();
        signs.moveTo(-m * 0.7f, -c - m * 0.95f);
        signs.lineTo(m * 0.95f, -c);
        signs.lineTo(-m * 0.7f, -c + m * 0.95f);
        signs.close();
        ring.setStrokeWidth(Math.max(1, r * 0.018f));
    }

    /** Whether it hears somebody, speaks, or neither. */
    public void does(int what) {
        does = what;
        thinks = false;
        if (what == REST) loud = 0;
        invalidate();
    }

    /** How loud this moment of the speech is, from nothing to one. */
    public void level(float much) {
        loud = moves ? much : 0;
        // Each strong word of its own sends a ring out.
        long now = System.nanoTime();
        if (does == SPEAKS && much > 0.45f && now - rung > 420_000_000L) {
            rung = now;
            wave(1);
        }
        invalidate();
    }

    public void think(boolean on) {
        thinks = on;
        if (on) does = REST;
        invalidate();
    }

    /** One wave says that it saw, three that it did. */
    public void wave(int n) {
        waves = n;
        told = System.nanoTime();
        invalidate();
    }

    /** The line of the mark, and the light that runs along it. */
    private void mark(Canvas c, float r) {
        float thick = r * (0.088f + 0.045f * felt), whole = along.getLength();
        line.setColor((pale ? 0x1c000000 : 0x26000000) | light);
        for (int i = 3; i > 0; i--) {
            line.setStrokeWidth(thick + r * 0.075f * i * (1 + felt));
            c.drawPath(eight, line);
        }
        line.setColor(0xff000000 | ink);
        line.setStrokeWidth(thick);
        c.drawPath(eight, line);
        fill.setShader(null);
        fill.setColor(0xff000000 | ink);
        c.drawPath(signs, fill);
        for (int i = 0; i < 6; i++) {
            float from = (flow * 0.26f) % 1 * whole + whole * 0.022f * i;
            line.setColor((30 + i * 22) << 24 | glint);
            piece.rewind();
            along.getSegment(from % whole, Math.min(whole, from % whole + whole * 0.03f), piece, true);
            c.drawPath(piece, line);
        }
    }

    private boolean chosen() {
        return getParent() instanceof View && ((View) getParent()).getParent() instanceof View && ((View) ((View) getParent()).getParent()).isFocused();
    }

    /** A lens that nobody touches draws nothing. It only looks now and then whether it has been chosen. */
    private void wake() {
        if (chosen()) invalidate();
        else rest();
    }

    private void rest() {
        removeCallbacks(wake);
        if (isAttachedToWindow()) postDelayed(wake, 150);
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        removeCallbacks(wake);
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        long now = System.nanoTime();
        float past = Math.min(0.1f, (now - at) / 1e9f), half = getWidth() / 2f, r = own;
        at = now;
        boolean lit = chosen();
        // It rises at once with a word and falls softly after it.
        float want = big ? loud : lit ? 0.4f : 0.15f;
        felt += (want - felt) * Math.min(1, past * (want > felt ? 26 : 9));
        high += ((does == REST && !thinks ? 0 : 1) - high) * Math.min(1, past * 7);
        if (moves) flow += past * (thinks ? 2.6f : lit && !big ? 1.4f : 0.5f + 0.6f * high + 1.6f * felt);
        float size = thinks ? 0.94f : 1 + (big ? 0.07f * felt : 0);
        small += (size - small) * Math.min(1, past * 9);
        c.save();
        c.translate(half, getHeight() / 2f);
        {
            aura.setAlpha(Math.round(255 * Math.min(1, 0.62f + felt * 0.38f)));
            c.drawCircle(0, 0, half, aura);
            for (int i = 0; high > 0.02f && i < 3; i++) {
                float q = (flow * 0.32f + i / 3f) % 1, far = r * (1.06f + q * 0.95f), swing = r * felt * 0.09f * (1 - q);
                wave.rewind();
                for (int k = 0; k <= 96; k++) {
                    double a = Math.PI * 2 * k / 96;
                    float z = far + swing * (float) Math.sin(a * 9 + flow * 5 + i), x = z * (float) Math.cos(a), y = z * (float) Math.sin(a);
                    if (k == 0) wave.moveTo(x, y);
                    else wave.lineTo(x, y);
                }
                wave.close();
                ring.setColor(Math.round(255 * high * (1 - q) * Math.min(1, 0.16f + felt * 0.6f)) << 24 | mix(light, deepest, 0.2f));
                c.drawPath(wave, ring);
            }
        }
        float since = (now - told) / 1e9f;
        for (int i = 0; i < waves; i++) {
            float p = (since - i * 0.14f) / 0.9f;
            if (p <= 0 || p >= 1) continue;
            ring.setColor(Math.round((1 - p) * 190) << 24 | mix(light, deepest, 0.2f));
            c.drawCircle(0, 0, r + (half - r) * (1 - (1 - p) * (1 - p)), ring);
        }
        c.scale(small, small);
        fill.setColor(0xffffffff);
        fill.setShader(body);
        c.drawCircle(0, 0, r, fill);
        c.save();
        c.scale(1 + 0.08f * felt, 1 + 0.08f * felt);
        mark(c, r);
        c.restore();
        fill.setColor(0xffffffff);
        fill.setShader(edge);
        c.drawCircle(0, 0, r, fill);
        // The light of a window on the glass.
        fill.setShader(window);
        c.drawOval(-r * 0.62f, -r * 0.94f, r * 0.62f, -r * 0.34f, fill);
        c.restore();
        if (moves && getVisibility() == VISIBLE && (big || lit) || since < 1.4f) postInvalidateDelayed(big ? 16 : 33);
        else if (moves) rest();
    }
}
