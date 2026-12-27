package com.ahmedelbehiry.infinitylauncher;

import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;

/** The sign of the network in the bar: waves that fill with the strength of the Wi-Fi, a net of three boxes for a cable, and a stroke through the waves while there is none. */
final class Signal extends Drawable {
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String way;
    private final int waves;
    private int colour = 0xffffffff;

    /** `waves` is how many of the three are full. */
    Signal(String way, int waves) {
        this.way = way;
        this.waves = waves;
        pen.setStrokeCap(Paint.Cap.ROUND);
        pen.setStrokeJoin(Paint.Join.ROUND);
    }

    /** From what Android measures, in dBm. A television that tells nothing has all three. */
    static int waves(int dbm) {
        return dbm >= 0 || dbm < -200 || dbm >= -62 ? 3 : dbm >= -74 ? 2 : 1;
    }

    @Override
    public void draw(Canvas c) {
        c.save();
        c.translate(getBounds().left, getBounds().top);
        c.scale(getBounds().width() / 24f, getBounds().height() / 24f);
        if ("cable".equals(way)) cable(c);
        else fan(c, "offline".equals(way));
        c.restore();
    }

    private void fan(Canvas c, boolean none) {
        for (int i = 0; i < 3; i++) {
            float r = 5 + i * 4;
            pen.setStyle(Paint.Style.STROKE);
            pen.setStrokeWidth(2);
            pen.setColor(!none && i < waves ? colour : faint());
            c.drawArc(12 - r, 18.8f - r, 12 + r, 18.8f + r, 225, 90, false, pen);
        }
        pen.setStyle(Paint.Style.FILL);
        pen.setColor(none ? faint() : colour);
        c.drawCircle(12, 18.8f, 1.6f, pen);
        if (!none) return;
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(2);
        pen.setColor(0xffe0604a);
        c.drawLine(4.5f, 4, 19.5f, 20.5f, pen);
    }

    private void cable(Canvas c) {
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(1.9f);
        pen.setColor(colour);
        c.drawRoundRect(8.6f, 3, 15.4f, 8.6f, 1.4f, 1.4f, pen);
        c.drawRoundRect(2.6f, 15.4f, 9.4f, 21, 1.4f, 1.4f, pen);
        c.drawRoundRect(14.6f, 15.4f, 21.4f, 21, 1.4f, 1.4f, pen);
        Path p = new Path();
        p.moveTo(12, 8.6f);
        p.lineTo(12, 12);
        p.moveTo(6, 15.4f);
        p.lineTo(6, 12);
        p.lineTo(18, 12);
        p.lineTo(18, 15.4f);
        c.drawPath(p, pen);
    }

    private int faint() {
        return colour & 0xffffff | 0x4d000000;
    }

    @Override
    public void setTintList(ColorStateList tint) {
        if (tint == null) return;
        colour = tint.getDefaultColor();
        invalidateSelf();
    }

    @Override
    public void setAlpha(int alpha) {
    }

    @Override
    public void setColorFilter(ColorFilter filter) {
    }

    @Override
    @SuppressWarnings("deprecation")
    public int getOpacity() {
        return PixelFormat.TRANSLUCENT;
    }
}
