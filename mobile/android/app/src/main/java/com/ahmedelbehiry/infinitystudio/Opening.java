package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.view.View;
import android.view.ViewGroup;

/** What a television shows while the app is loading: the name on black, and a line under it that fills as the parts of the app arrive. */
final class Opening extends View {
    private static final int LONGEST = 25000;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Drawable name;
    private float part = 0.04f, aim = 0.12f;
    private long last;
    private boolean leaving;

    Opening(Context c) {
        super(c);
        name = c.getDrawable(R.drawable.logo);
        setBackgroundColor(Color.BLACK);
        setContentDescription("Infinity Studio");
        // Whatever goes wrong behind it, it never stays in the way.
        postDelayed(this::leave, LONGEST);
    }

    /** How much of the app has arrived, from 0 to 1. It never goes back. */
    void at(float to) {
        aim = Math.max(aim, Math.min(1, to));
        invalidate();
    }

    void leave() {
        if (leaving) return;
        leaving = true;
        at(1);
        animate().alpha(0).setStartDelay(260).setDuration(220).withEndAction(() -> {
            if (getParent() instanceof ViewGroup) ((ViewGroup) getParent()).removeView(this);
        }).start();
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), wide = w * 0.36f, high = wide * 100 / 426, top = h * 0.5f - high * 0.75f;
        name.setBounds(Math.round((w - wide) / 2), Math.round(top), Math.round((w + wide) / 2), Math.round(top + high));
        name.draw(c);
        long now = android.os.SystemClock.uptimeMillis();
        float step = last == 0 ? 0 : Math.min(50, now - last) / 1000f;
        last = now;
        part += (aim - part) * Math.min(1, step * (leaving ? 14 : 5));
        float line = w * 0.24f, thick = Math.max(4, h / 216f), left = (w - line) / 2, y = top + high * 1.75f;
        pen.setColor(0xff2a2620);
        c.drawRoundRect(left, y, left + line, y + thick, thick / 2, thick / 2, pen);
        pen.setColor(0xffe6bf72);
        float to = Math.max(thick, line * part);
        boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
        c.drawRoundRect(rtl ? left + line - to : left, y, rtl ? left + line : left + to, y + thick, thick / 2, thick / 2, pen);
        if (aim - part > 0.002f) postInvalidateOnAnimation();
        else last = 0;
    }
}
