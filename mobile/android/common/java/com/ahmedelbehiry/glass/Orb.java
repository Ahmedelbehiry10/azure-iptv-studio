package com.ahmedelbehiry.glass;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** The assistant: a ball of glass with sheets of golden light that turn inside it. They swell with the voice of whoever speaks, hurry while it thinks, and rings go out from it when it speaks or has done something. */
public final class Orb extends View {
    public static final int REST = 0, HEARS = 1, SPEAKS = 2;
    private static final int[] SHEETS = {0xffd682, 0xec9628, 0xffecbc, 0xd6761a, 0xffc860};
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), add = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), aura = new Paint(Paint.DITHER_FLAG);
    private final boolean moves, big;
    private final Path ball = new Path(), sheet = new Path(), top = new Path(), wave = new Path();
    private final Shader[] sheets = new Shader[5];
    private Shader body, thread, core, deep, foot, window;
    private int does, waves;
    private float loud, felt, high, flow, small = 1, own;
    private boolean thinks;
    private long at = System.nanoTime(), told, rung;

    /** `rings` leaves room round the ball for its light and its waves. */
    public Orb(Context app, boolean moves, boolean rings) {
        super(app);
        this.moves = moves;
        big = rings;
        PorterDuffXfermode light = new PorterDuffXfermode(PorterDuff.Mode.ADD);
        add.setXfermode(light);
        line.setXfermode(light);
        line.setStyle(Paint.Style.STROKE);
        ring.setStyle(Paint.Style.STROKE);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    /** All of it is measured from the middle of the ball. */
    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        float r = own = w * (big ? 0.235f : 0.46f);
        Shader.TileMode end = Shader.TileMode.CLAMP;
        ball.rewind();
        ball.addCircle(0, 0, r, Path.Direction.CW);
        aura.setShader(new RadialGradient(0, 0, w / 2f, new int[]{0x9ee8aa42, 0x78e8aa42, 0x00e8aa42}, new float[]{0, 0.47f, 1}, end));
        body = new LinearGradient(-r * 0.5f, -r, r * 0.4f, r, new int[]{0xff7a4a12, 0xff3a1f06, 0xffa8671a}, null, end);
        for (int i = 0; i < 5; i++) sheets[i] = new LinearGradient(-r, 0, r, 0, new int[]{SHEETS[i], 0xff000000 | SHEETS[i], SHEETS[i]}, null, end);
        thread = new LinearGradient(-r, 0, r, 0, new int[]{0x00fff4d8, 0xfffff4d8, 0x00fff4d8}, null, end);
        core = new RadialGradient(0, 0, r * 0.62f, 0xffffe2a0, 0x00ffbe5a, end);
        deep = new RadialGradient(0, 0, r, new int[]{0x001e0e00, 0x0a1e0e00, 0x801e0e00, 0x8cffd68c}, new float[]{0, 0.72f, 0.93f, 1}, end);
        foot = new RadialGradient(0, r * 0.98f, r * 0.85f, 0xbfffc460, 0x00ffc460, end);
        window = new LinearGradient(0, -r * 0.92f, 0, -r * 0.18f, 0x9effffff, 0x00ffffff, end);
        line.setStrokeWidth(Math.max(1, r * 0.012f));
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

    /** A sheet of light between two curves, and the bright thread along its edge. */
    private void sheet(Canvas c, int i, float r) {
        float p = flow * (0.55f + i * 0.13f) + i * 1.26f, h = r * (0.2f + 0.1f * (i % 3) + felt * 0.42f);
        sheet.rewind();
        top.rewind();
        for (int k = 0; k <= 32; k++) {
            float q = k / 16f - 1, y = (float) Math.sin(q * 2.6f + p) * h * (1 - q * q) * 1.5f;
            if (k == 0) {
                sheet.moveTo(q * r, y);
                top.moveTo(q * r, y);
            } else {
                sheet.lineTo(q * r, y);
                top.lineTo(q * r, y);
            }
        }
        for (int k = 32; k >= 0; k--) {
            float q = k / 16f - 1;
            sheet.lineTo(q * r, (float) Math.sin(q * 2.1f + p * 1.25f + 0.9f) * h * (1 - q * q) * 0.7f + r * 0.1f);
        }
        sheet.close();
        c.save();
        c.rotate((float) Math.toDegrees(Math.sin(p * 0.5f) * 0.6f + i * 0.63f));
        add.setShader(sheets[i]);
        add.setAlpha(Math.round(255 * (0.34f + felt * 0.3f)));
        c.drawPath(sheet, add);
        line.setShader(thread);
        line.setAlpha(Math.round(255 * Math.min(1, 0.5f + felt * 0.4f)));
        c.drawPath(top, line);
        c.restore();
    }

    @Override
    protected void onDraw(Canvas c) {
        long now = System.nanoTime();
        float past = Math.min(0.1f, (now - at) / 1e9f), half = getWidth() / 2f, r = own;
        at = now;
        boolean lit = getParent() instanceof View && ((View) getParent()).getParent() instanceof View && ((View) ((View) getParent()).getParent()).isFocused();
        // It rises at once with a word and falls softly after it.
        float want = big ? loud : lit ? 0.4f : 0.15f;
        felt += (want - felt) * Math.min(1, past * (want > felt ? 26 : 9));
        high += ((does == REST && !thinks ? 0 : 1) - high) * Math.min(1, past * 7);
        if (moves) flow += past * (thinks ? 2.6f : lit && !big ? 1.4f : 0.5f + 0.6f * high + 1.6f * felt);
        float size = thinks ? 0.94f : 1 + (big ? 0.07f * felt : 0);
        small += (size - small) * Math.min(1, past * 9);
        c.save();
        c.translate(half, getHeight() / 2f);
        if (big) {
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
                ring.setColor(Math.round(255 * high * (1 - q) * Math.min(1, 0.16f + felt * 0.6f)) << 24 | 0xe2ae52);
                c.drawPath(wave, ring);
            }
        }
        float since = (now - told) / 1e9f;
        for (int i = 0; i < waves; i++) {
            float p = (since - i * 0.14f) / 0.9f;
            if (p <= 0 || p >= 1) continue;
            ring.setColor(Math.round((1 - p) * 190) << 24 | 0xe2ae52);
            c.drawCircle(0, 0, r + (half - r) * (1 - (1 - p) * (1 - p)), ring);
        }
        c.scale(small, small);
        c.save();
        c.clipPath(ball);
        fill.setShader(body);
        c.drawCircle(0, 0, r, fill);
        for (int i = 0; i < 5; i++) sheet(c, i, r);
        c.save();
        c.translate((float) Math.cos(flow) * r * 0.18f, r * 0.1f + (float) Math.sin(flow * 1.3f) * r * 0.12f);
        add.setShader(core);
        add.setAlpha(Math.round(255 * Math.min(1, 0.4f + felt * 0.45f)));
        c.drawCircle(0, 0, r * 0.62f, add);
        c.restore();
        fill.setShader(deep);
        c.drawCircle(0, 0, r, fill);
        add.setShader(foot);
        add.setAlpha(255);
        c.drawCircle(0, 0, r, add);
        // The light of a window on the glass.
        fill.setShader(window);
        c.drawOval(-r * 0.66f, -r * 0.91f, r * 0.66f, -r * 0.19f, fill);
        c.restore();
        ring.setColor(0xbfffe6b0);
        c.drawCircle(0, 0, r - 0.5f, ring);
        c.restore();
        if (moves && getVisibility() == VISIBLE && (big || lit) || since < 1.4f) postInvalidateDelayed(big ? 16 : 33);
        else if (moves) postInvalidateDelayed(120);
    }
}
