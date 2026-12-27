package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

import java.util.Random;

/** What moves in each room: dust in the light of the projector, the work of JARVIS, the water of the gate, the sun on the wall. It stands still while the screen is not looked at. */
final class Life extends View {
    private static final int GRAINS = 46;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint();
    private final float[] x = new float[GRAINS], y = new float[GRAINS], far = new float[GRAINS], way = new float[GRAINS];
    private final Random luck = new Random(7);
    private Look look = Look.of("");
    private boolean on;
    private long from;

    Life(Context app) {
        super(app);
        for (int i = 0; i < GRAINS; i++) {
            x[i] = luck.nextFloat();
            y[i] = luck.nextFloat();
            far[i] = 0.3f + luck.nextFloat() * 0.7f;
            way[i] = luck.nextFloat() * 6.28f;
        }
        setWillNotDraw(false);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void dress(Look look) {
        this.look = look;
        glow.setShader(null);
        invalidate();
    }

    void run(boolean on) {
        this.on = on;
        if (on) {
            from = System.nanoTime();
            invalidate();
        }
    }

    private int light(int colour, float much) {
        return colour & 0xffffff | Math.round(Math.max(0, Math.min(1, much)) * 255) << 24;
    }

    private void grains(Canvas c, float u, float t, int colour, float l, float top, float w, float h, float much) {
        for (int i = 0; i < GRAINS; i++) {
            float gx = l + ((x[i] + t * 0.004f * far[i]) % 1) * w, gy = top + (1 - (y[i] + t * 0.007f * far[i]) % 1) * h;
            pen.setColor(light(colour, much * far[i] * (0.55f + 0.45f * (float) Math.sin(t * 0.8f + way[i]))));
            c.drawCircle((gx + (float) Math.sin(t * 0.3f + way[i]) * 14) * u, gy * u, (0.9f + 1.7f * far[i]) * u, pen);
        }
    }

    @Override
    protected void onDraw(Canvas c) {
        float u = getWidth() / 1920f, t = (System.nanoTime() - from) / 1e9f;
        int[] s = look.screen;
        pen.setStyle(Paint.Style.FILL);
        switch (look.name) {
            case "stark": {
                // The orb of the picture stands here.
                float cx = 286, cy = 473;
                pen.setStyle(Paint.Style.STROKE);
                for (int k = 0; k < 4; k++) {
                    float r = 178 + k * 17, a = t * (k % 2 == 0 ? 14 : -10) / (1 + k * 0.4f) + k * 70;
                    pen.setStrokeWidth((k == 1 ? 5 : 1.6f) * u);
                    pen.setColor(light(k == 2 ? 0x8fd3f0 : look.accent, k == 1 ? 0.5f : 0.34f));
                    for (int p = 0; p < 3; p++) c.drawArc((cx - r) * u, (cy - r) * u, (cx + r) * u, (cy + r) * u, a + p * 120, 26 + 22 * k, false, pen);
                }
                pen.setStyle(Paint.Style.FILL);
                for (int i = 0; i < GRAINS; i++) {
                    double a = way[i] + t * 0.22 * far[i], r = 60 + 110 * y[i];
                    pen.setColor(light(look.accent, 0.35f + 0.5f * (float) Math.abs(Math.sin(t * 1.3 * far[i] + way[i]))));
                    c.drawCircle((float) (cx + Math.cos(a) * r) * u, (float) (cy + Math.sin(a) * r * 0.86) * u, 1.8f * u, pen);
                }
                break;
            }
            case "gate": {
                float cx = s[0] + s[2] / 2f, cy = s[1] + s[3] / 2f;
                if (glow.getShader() == null) glow.setShader(new RadialGradient(cx * u, cy * u, 560 * u, new int[]{0x883c8cdc, 0x443c8cdc, 0}, new float[]{0.35f, 0.7f, 1}, Shader.TileMode.CLAMP));
                glow.setAlpha(Math.round(150 + 70 * (float) Math.sin(t * 0.9f)));
                c.drawCircle(cx * u, cy * u, 560 * u, glow);
                grains(c, u, t * 2, 0x9fd8ff, cx - 380, cy - 330, 760, 700, 0.7f);
                break;
            }
            case "gallery":
            case "day": {
                if (glow.getShader() == null) glow.setShader(new LinearGradient(0, 0, 420 * u, 150 * u, new int[]{0, 0x30fffaf0, 0x30fffaf0, 0}, new float[]{0, 0.4f, 0.6f, 1}, Shader.TileMode.REPEAT));
                c.save();
                c.translate((float) Math.sin(t * 0.05f) * 160 * u, 0);
                c.drawRect(-200 * u, 0, getWidth() + 200 * u, 800 * u, glow);
                c.restore();
                grains(c, u, t, 0xb48a4a, 0, 60, 1900, 720, 0.24f);
                break;
            }
            case "grid": {
                pen.setStrokeWidth(3 * u);
                for (int i = 0; i < 12; i++) {
                    // Lights run down the street, quicker as they come nearer.
                    float d = (x[i] + t * 0.09f * far[i]) % 1, e = d * d, side = i % 2 == 0 ? -1 : 1, px = 960 + side * (60 + 900 * e), py = 560 + 520 * e;
                    pen.setColor(light(i % 3 == 0 ? 0xffa04a : look.accent, 0.75f * Math.min(1, d * 3)));
                    c.drawLine(px * u, py * u, (px + side * 70 * e) * u, (py + 40 * e) * u, pen);
                }
                break;
            }
            default:
                if ("gold".equals(look.name)) grains(c, u, t, 0xe8eefc, 260, 160, 760, 420, 0.75f);
                else grains(c, u, t, 0xffe2b0, 60, 120, 1300, 700, 0.4f);
        }
        if (on) postInvalidateDelayed(33);
    }
}
