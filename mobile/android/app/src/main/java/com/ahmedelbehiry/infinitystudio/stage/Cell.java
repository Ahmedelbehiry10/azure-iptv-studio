package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;
import android.view.animation.DecelerateInterpolator;

/** Draws one thing. It is drawn once and kept by the graphics processor; when it moves or grows nothing is drawn again. */
final class Cell extends View {
    private static final DecelerateInterpolator SOFT = new DecelerateInterpolator(1.8f);
    private final Pics pics;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
    private final RectF box = new RectF();
    private final Runnable came = this::arrived;
    private Skin skin;
    private Shader slope;
    private Pics.Shot[] shots = {};
    private Shader[] shaders = {};
    Item item;
    /** Which of its row it shows. */
    int at = -1;
    boolean lit;

    Cell(Context c, Pics pics) {
        super(c);
        this.pics = pics;
        setOutlineProvider(null);
    }

    void show(Item next, Skin look) {
        // It may have been made just before another look was chosen: then the same thing comes once more, in other colours.
        if (next != null) look = next.skin;
        if (item == next && skin == look) return;
        boolean same = item != null && next != null && skin == look && item.raw.equals(next.raw);
        item = next;
        skin = look;
        slope = null;
        if (same) return;
        drop();
        int n = next == null ? 0 : next.parts.length;
        shots = new Pics.Shot[n];
        shaders = new Shader[n];
        ask();
        setContentDescription(next == null ? null : next.told());
        invalidate();
    }

    private void ask() {
        if (item == null) return;
        for (int i = 0; i < item.parts.length; i++) {
            Item.Part a = item.parts[i];
            if (a.kind != Item.PICTURE || a.address.isEmpty()) continue;
            if (shots[i] == null || (shots[i].picture == null && !shots[i].failed)) shots[i] = pics.take(a.address, Math.max(1, Math.round(a.w)), Math.max(1, Math.round(a.h)), a.how, skin.day, came);
        }
    }

    private void arrived() {
        invalidate();
    }

    /** It is out of sight: the pictures it still waits for are not wanted any more. */
    void drop() {
        for (Pics.Shot s : shots) pics.leave(s, came);
        shots = new Pics.Shot[0];
        shaders = new Shader[0];
    }

    void rest() {
        show(null, skin);
        light(false, false);
        at = -1;
        setVisibility(INVISIBLE);
    }

    void light(boolean on, boolean soft) {
        // What is chosen is drawn over its neighbours. Its place among them stays, so nothing has to be laid out again.
        mark(on);
        float to = on && item != null ? item.zoom : 1;
        if (!soft) {
            animate().cancel();
            setScaleX(to);
            setScaleY(to);
        } else if (getScaleX() != to) animate().scaleX(to).scaleY(to).setDuration(on ? 170 : 130).setInterpolator(SOFT).start();
    }

    /** While an arrow is held it grows as the light comes near, and nothing else is set in motion for it. */
    void near(float by) {
        float to = item == null ? 1 : 1 + (item.zoom - 1) * Math.max(0, Math.min(1, by));
        if (getScaleX() == to) return;
        animate().cancel();
        setScaleX(to);
        setScaleY(to);
    }

    /** Only says which one is chosen. */
    void mark(boolean on) {
        if (lit != on) {
            lit = on;
            if (item != null && item.turns) invalidate();
        }
        setTranslationZ(on ? 1 : 0);
    }

    /** A short dip under the finger. */
    void dip() {
        float to = item == null || !lit ? 1 : item.zoom;
        animate().cancel();
        setScaleX(to * 0.96f);
        setScaleY(to * 0.96f);
        animate().scaleX(to).scaleY(to).setDuration(180).setInterpolator(SOFT).start();
    }

    @Override
    public boolean hasOverlappingRendering() {
        return false;
    }

    @Override
    protected void onDraw(Canvas c) {
        if (item == null) return;
        boolean on = lit && item.fills;
        pen.setShader(null);
        pen.setStyle(Paint.Style.FILL);
        if (on) {
            pen.setColor(0xffffffff);
            pen.setShader(skin.light(item.w, item.h));
            c.drawRoundRect(0, 0, item.w, item.h, item.r, item.r, pen);
            pen.setShader(null);
        } else if (item.fill != 0) {
            pen.setColor(item.fill);
            if (item.card && !skin.day) {
                if (slope == null) slope = new LinearGradient(0, 0, item.w * 0.3f, item.h, skin.top, item.fill, Shader.TileMode.CLAMP);
                pen.setColor(0xffffffff);
                pen.setShader(slope);
            }
            c.drawRoundRect(0, 0, item.w, item.h, item.r, item.r, pen);
            pen.setShader(null);
            if (item.line != 0) edge(c, 0, 0, item.w, item.h, item.r, item.line, 1.6f);
        }
        boolean shown = false;
        for (int i = 0; i < item.parts.length; i++) {
            Item.Part a = item.parts[i];
            if (a.instead && shown || a.only && !lit) continue;
            int colour = on ? a.lit : a.colour;
            if (item.off) colour = fade(colour);
            switch (a.kind) {
                case Item.TEXT:
                    c.save();
                    c.translate(a.x, a.y + a.r);
                    if (a.y + a.r >= 0 && a.y + a.r + a.words.getHeight() <= item.h + 1) {
                        a.words.getPaint().setColor(colour);
                        a.words.draw(c);
                    } else c.drawPicture(outside(a, colour));
                    c.restore();
                    break;
                case Item.BOX:
                    pen.setColor(colour);
                    if (a.thick > 0) edge(c, a.x, a.y, a.w, a.h, a.r, colour, a.thick);
                    else {
                        c.drawRoundRect(a.x, a.y, a.x + a.w, a.y + a.h, a.r, a.r, pen);
                        if (a.line != 0 && !on) edge(c, a.x, a.y, a.w, a.h, a.r, a.line, 1.6f);
                    }
                    break;
                case Item.PICTURE:
                    shown = picture(c, a, i);
                    break;
                case Item.ICON:
                    if (a.path == null) break;
                    pen.setColor(colour);
                    c.save();
                    c.translate(a.x, a.y);
                    c.scale(a.w / 24, a.h / 24);
                    if (a.part == 1) c.drawPath(a.path, pen);
                    else {
                        pen.setStyle(Paint.Style.STROKE);
                        pen.setStrokeWidth(a.thick);
                        pen.setStrokeCap(Paint.Cap.ROUND);
                        pen.setStrokeJoin(Paint.Join.ROUND);
                        c.drawPath(a.path, pen);
                        pen.setStyle(Paint.Style.FILL);
                    }
                    c.restore();
                    break;
                case Item.BAR:
                    pen.setColor(on ? 0x33000000 : skin.day ? 0x33000000 : 0x59ffffff);
                    if (a.how == 0) c.drawRoundRect(a.x, a.y, a.x + a.w, a.y + a.h, a.h / 2, a.h / 2, pen);
                    pen.setColor(colour);
                    float full = Math.max(a.h, a.w * a.part);
                    if (a.part > 0) c.drawRoundRect(a.rtl ? a.x + a.w - full : a.x, a.y, a.rtl ? a.x + a.w : a.x + full, a.y + a.h, a.h / 2, a.h / 2, pen);
                    break;
                case Item.LINES:
                    if (a.path == null) break;
                    edgePen(colour, a.thick);
                    c.save();
                    c.translate(a.x, a.y);
                    c.drawPath(a.path, pen);
                    c.restore();
                    pen.setStyle(Paint.Style.FILL);
                    break;
                default:
                    if (a.shades.length < 2) break;
                    if (shaders[i] == null) shaders[i] = new LinearGradient(a.x + a.x1, a.y + a.y1, a.x + a.x2, a.y + a.y2, a.shades, a.stops, Shader.TileMode.CLAMP);
                    pen.setColor(0xffffffff);
                    pen.setShader(shaders[i]);
                    c.drawRoundRect(a.x, a.y, a.x + a.w, a.y + a.h, a.r, a.r, pen);
                    pen.setShader(null);
            }
        }
    }

    /** Lines of words that begin outside of the view are left out by the system when they are drawn straight on it. */
    private static android.graphics.Picture outside(Item.Part a, int colour) {
        if (a.drawn != null && a.inked == colour) return a.drawn;
        android.graphics.Picture p = new android.graphics.Picture();
        a.words.getPaint().setColor(colour);
        a.words.draw(p.beginRecording(Math.max(1, a.words.getWidth()), Math.max(1, a.words.getHeight())));
        p.endRecording();
        a.drawn = p;
        a.inked = colour;
        return p;
    }

    private boolean picture(Canvas c, Item.Part a, int i) {
        Pics.Shot s = i < shots.length ? shots[i] : null;
        if (s == null || s.picture == null) {
            if (a.how == Pics.COVER) {
                pen.setColor(skin.card2);
                c.drawRoundRect(a.x, a.y, a.x + a.w, a.y + a.h, a.r, a.r, pen);
            }
            return false;
        }
        if (a.r < 1) {
            box.set(a.x, a.y, a.x + a.w, a.y + a.h);
            pen.setColor(0xffffffff);
            c.drawBitmap(s.picture, null, box, pen);
            return true;
        }
        if (shaders[i] == null) {
            shaders[i] = new BitmapShader(s.picture, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.setScale(a.w / s.picture.getWidth(), a.h / s.picture.getHeight());
            m.postTranslate(a.x, a.y);
            shaders[i].setLocalMatrix(m);
        }
        pen.setColor(0xffffffff);
        pen.setShader(shaders[i]);
        c.drawRoundRect(a.x, a.y, a.x + a.w, a.y + a.h, a.r, a.r, pen);
        pen.setShader(null);
        return true;
    }

    private static int fade(int colour) {
        return (colour & 0xffffff) | ((colour >>> 24) * 2 / 5) << 24;
    }

    private void edgePen(int colour, float thick) {
        pen.setColor(colour);
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(thick);
    }

    private void edge(Canvas c, float x, float y, float w, float h, float r, int colour, float thick) {
        edgePen(colour, thick);
        c.drawRoundRect(x + thick / 2, y + thick / 2, x + w - thick / 2, y + h - thick / 2, Math.max(0, r - thick / 2), Math.max(0, r - thick / 2), pen);
        pen.setStyle(Paint.Style.FILL);
    }
}
