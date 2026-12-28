package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;

/** The line of light round what is chosen. */
final class Frame extends View {
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private float w, h, r, u = 1;
    private Skin skin;

    Frame(Context c) {
        super(c);
        setOutlineProvider(null);
        setTranslationZ(2);
        setVisibility(INVISIBLE);
    }

    void around(float w, float h, float r, float u, Skin skin) {
        if (this.w == w && this.h == h && this.r == r && this.skin == skin) return;
        this.w = w;
        this.h = h;
        this.r = r;
        this.u = u;
        this.skin = skin;
        layout(0, 0, Math.round(w), Math.round(h));
        invalidate();
    }

    @Override
    public boolean hasOverlappingRendering() {
        return false;
    }

    @Override
    protected void onDraw(Canvas c) {
        if (skin == null) return;
        pen.setStyle(Paint.Style.STROKE);
        if (!skin.day) for (int i = 5; i > 0; i--) {
            pen.setStrokeWidth(i * 6 * u);
            pen.setColor((skin.ring & 0xffffff) | 0x12000000);
            line(c, 5 * u);
        }
        pen.setStrokeWidth(4 * u);
        pen.setColor(skin.ring);
        line(c, 6 * u);
    }

    private void line(Canvas c, float out) {
        c.drawRoundRect(-out, -out, w + out, h + out, r + out, r + out, pen);
    }
}
