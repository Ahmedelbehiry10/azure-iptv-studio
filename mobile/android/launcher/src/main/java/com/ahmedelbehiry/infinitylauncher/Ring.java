package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;
import android.view.ViewTreeObserver;

/** One line of gold that walks from what was lit to what is lit now, and stays round it while the page moves. */
final class Ring extends View implements ViewTreeObserver.OnPreDrawListener {
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final java.util.function.Supplier<View> lit;
    private final float u;
    private final boolean soft;
    private final float[] at = new float[4], to = new float[4];
    private final int[] spot = new int[2], own = new int[2];
    private boolean there;
    private long last;

    Ring(Context app, float u, int colour, boolean soft, java.util.function.Supplier<View> lit) {
        super(app);
        this.u = u;
        this.soft = soft;
        this.lit = lit;
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(4 * u);
        pen.setColor(colour);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        getViewTreeObserver().addOnPreDrawListener(this);
    }

    @Override
    protected void onDetachedFromWindow() {
        getViewTreeObserver().removeOnPreDrawListener(this);
        super.onDetachedFromWindow();
    }

    @Override
    public boolean onPreDraw() {
        View v = lit.get();
        if (v == null || !v.isAttachedToWindow() || v.getWidth() == 0) {
            if (there) invalidate();
            there = false;
            return true;
        }
        float size = 1;
        for (Object p = v; p instanceof View; p = ((View) p).getParent()) size *= ((View) p).getScaleX();
        v.getLocationInWindow(spot);
        getLocationInWindow(own);
        float gap = 8 * u;
        to[0] = spot[0] - own[0] - gap;
        to[1] = spot[1] - own[1] - gap;
        to[2] = to[0] + v.getWidth() * size + 2 * gap;
        to[3] = to[1] + v.getHeight() * size + 2 * gap;
        long now = System.nanoTime();
        float past = Math.min(0.05f, (now - last) / 1e9f), much = !there || !soft ? 1 : 1 - (float) Math.exp(-past * 24);
        last = now;
        boolean moved = !there;
        there = true;
        for (int i = 0; i < 4; i++) {
            float by = to[i] - at[i];
            if (Math.abs(by) < 0.4f) {
                if (by != 0) moved = true;
                at[i] = to[i];
                continue;
            }
            at[i] += by * much;
            moved = true;
        }
        if (moved) invalidate();
        return true;
    }

    @Override
    protected void onDraw(Canvas c) {
        if (there) c.drawRoundRect(at[0], at[1], at[2], at[3], 26 * u, 26 * u, pen);
    }
}
