package com.ahmedelbehiry.infinitylauncher;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;
import android.view.ViewGroup;

/** The page as it was. A circle opens in it from where the person chose, and the new look is seen through it. */
final class Wipe extends View {
    private final Bitmap old;
    private final Paint pen = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Path hole = new Path();
    private final float x, y;
    private float r;

    Wipe(Context app, Bitmap old, float x, float y) {
        super(app);
        this.old = old;
        this.x = x;
        this.y = y;
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void go(int w, int h) {
        ValueAnimator a = ValueAnimator.ofFloat(0, (float) Math.hypot(Math.max(x, w - x), Math.max(y, h - y))).setDuration(640);
        a.setInterpolator(new android.view.animation.PathInterpolator(0.4f, 0, 0.2f, 1));
        a.addUpdateListener(v -> {
            r = (float) v.getAnimatedValue();
            invalidate();
        });
        a.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator done) {
                if (getParent() instanceof ViewGroup) ((ViewGroup) getParent()).removeView(Wipe.this);
            }
        });
        a.start();
    }

    @Override
    protected void onDraw(Canvas c) {
        hole.rewind();
        hole.addCircle(x, y, r, Path.Direction.CW);
        c.save();
        c.clipOutPath(hole);
        c.drawBitmap(old, null, new android.graphics.Rect(0, 0, getWidth(), getHeight()), pen);
        c.restore();
    }
}
