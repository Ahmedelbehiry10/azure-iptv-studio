package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

/** One thing that can be lit: an app with its sign, or a key with words on it. */
final class Tile extends FrameLayout {
    static final PathInterpolator EASE = new PathInterpolator(0.22f, 1, 0.36f, 1);
    final Runnable go;
    /** What the screen of the room shows while this is lit. */
    Object sign;
    final String name;
    /** Held down, OK does this. */
    Runnable hold;
    /** The left and the right arrow change what this line says. */
    java.util.function.IntConsumer turn;
    private TextView state;
    private boolean line;
    private float gone;
    private View past;
    private final FrameLayout face;
    private final View ring;
    private final TextView words;
    private final TextView below;
    private final GradientDrawable ground = new GradientDrawable();
    private Look look;
    private final boolean key;
    private boolean bare, hung;
    private View under, bar;
    private Switch switched;

    /** The small sign at the end of a line that says whether a thing is on. */
    private final class Switch extends View {
        boolean yes;
        final float u;
        final android.graphics.Paint pen = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);

        Switch(Context app, float u) {
            super(app);
            this.u = u;
        }

        @Override
        protected void onDraw(android.graphics.Canvas c) {
            boolean lit = Tile.this.isFocused();
            float w = getWidth(), h = getHeight(), r = h / 2;
            pen.setColor(yes ? lit ? look.on : look.accent : (lit ? look.on : look.text) & 0xffffff | 0x48000000);
            c.drawRoundRect(0, 0, w, h, r, r, pen);
            pen.setColor(yes ? lit ? look.fill : look.night : 0xffffffff);
            boolean end = yes != (getLayoutDirection() == LAYOUT_DIRECTION_RTL);
            c.drawCircle(end ? w - r : r, r, r - 5 * u, pen);
        }
    }

    /** Without a ground of its own until it is lit: the signs and the names in the bar. */
    Tile bare() {
        bare = true;
        return this;
    }

    /** One of the belt: it is lit by the belt, which also moves it. */
    Tile hung() {
        hung = true;
        setFocusable(false);
        setFocusableInTouchMode(false);
        return this;
    }

    void glow(boolean on) {
        ring.animate().alpha(on ? 1 : 0).setDuration(110).start();
        below.animate().alpha(on ? 1 : 0).setDuration(170).start();
    }

    void toggle(boolean yes, float u, String said) {
        if (switched == null) {
            switched = new Switch(getContext(), u);
            LayoutParams at = new LayoutParams(Math.round(68 * u), Math.round(38 * u), Gravity.END | Gravity.CENTER_VERTICAL);
            at.setMarginEnd(Math.round(28 * u));
            face.addView(switched, at);
        }
        switched.yes = yes;
        switched.invalidate();
        setContentDescription(name + ", " + said);
    }

    /** The page that is open has a line under its name. */
    void here(boolean yes, float u, float w) {
        if (under == null) {
            under = new View(getContext());
            LayoutParams at = new LayoutParams(Math.round((w - 52) * u), Math.round(3 * u), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
            at.bottomMargin = Math.round(4 * u);
            face.addView(under, at);
        }
        under.setTag(yes);
    }

    /** The one that is chosen among several. */
    void chosen(int colour, float u) {
        ground.setStroke(Math.round(3 * u), colour);
    }

    void level(float part, float u, float w) {
        if (bar == null) {
            bar = new View(getContext());
            face.addView(bar, new LayoutParams(Math.round(w * u), Math.round(6 * u), Gravity.START | Gravity.BOTTOM));
        }
        bar.setBackgroundColor(isFocused() ? look.on : look.accent);
        bar.setPivotX(getLayoutDirection() == LAYOUT_DIRECTION_RTL ? w * u : 0);
        bar.animate().scaleX(Math.max(0, Math.min(1, part))).setDuration(120).start();
    }

    /** Something drawn by itself, under the light. */
    void hold(View v, int w, int h) {
        face.addView(v, 0, new LayoutParams(w, h, Gravity.CENTER));
        words.setVisibility(GONE);
    }

    FrameLayout inside() {
        return face;
    }

    /** A picture of a film: cut to the tile, but never through the faces, which stand high in a poster. */
    void film(android.graphics.Bitmap b, float u, float w, float h) {
        ImageView v = new ImageView(getContext());
        v.setScaleType(ImageView.ScaleType.MATRIX);
        android.graphics.Matrix m = new android.graphics.Matrix();
        float scale = Math.max(w * u / b.getWidth(), h * u / b.getHeight());
        m.setScale(scale, scale);
        m.postTranslate((w * u - b.getWidth() * scale) / 2, (h * u - b.getHeight() * scale) * 0.22f);
        v.setImageMatrix(m);
        v.setImageBitmap(b);
        v.setAlpha(0f);
        v.animate().alpha(1).setDuration(260).start();
        face.addView(v, 0, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        if (words.getVisibility() != GONE) words.setVisibility(INVISIBLE);
    }

    /** The name at the foot of a picture, on a shade that lets it be read. */
    void cap(String title, String small, Typeface bold, Typeface plain, float u) {
        android.widget.LinearLayout foot = new android.widget.LinearLayout(getContext());
        foot.setGravity(Gravity.BOTTOM);
        foot.setPadding(Math.round(20 * u), 0, Math.round(20 * u), Math.round(18 * u));
        foot.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xe0000000, 0}));
        for (int i = 0; i < 2; i++) {
            TextView t = new TextView(getContext());
            t.setText(i == 0 ? title : small);
            t.setTypeface(i == 0 ? bold : plain);
            t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, (i == 0 ? 25 : 21) * u);
            t.setTextColor(i == 0 ? 0xffffffff : 0xdcffffff);
            t.setSingleLine(true);
            t.setIncludeFontPadding(false);
            t.setTextAlignment(i == 0 ? TEXT_ALIGNMENT_VIEW_START : TEXT_ALIGNMENT_VIEW_END);
            if (i == 1) t.setPaddingRelative(Math.round(14 * u), 0, 0, 0);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
            foot.addView(t, new android.widget.LinearLayout.LayoutParams(i == 0 ? 0 : LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, i == 0 ? 1 : 0));
        }
        face.addView(foot, new LayoutParams(LayoutParams.MATCH_PARENT, Math.round(100 * u), Gravity.BOTTOM));
        words.setVisibility(GONE);
        below.setText("");
        setContentDescription(title + ", " + small);
    }

    /** `key` is a button: lit it takes the colour of the look. An app keeps its sign, grows, and shows its name below. */
    Tile(Context app, String name, boolean key, float u, float size, Typeface bold, Runnable go) {
        super(app);
        this.name = name;
        this.key = key;
        this.go = go;
        setClipChildren(false);
        setClipToPadding(false);
        setFocusable(true);
        // The remotes of many boxes are a mouse in the air. What is pointed at is lit too.
        setFocusableInTouchMode(true);
        setOnHoverListener((v, e) -> {
            if (e.getAction() == android.view.MotionEvent.ACTION_HOVER_ENTER && !isFocused()) requestFocus();
            return false;
        });
        setDefaultFocusHighlightEnabled(false);
        setContentDescription(name);
        setOnClickListener(v -> go.run());
        face = new FrameLayout(app);
        face.setBackground(ground);
        face.setClipToOutline(true);
        ring = new View(app);
        words = new TextView(app);
        words.setText(name);
        words.setTypeface(bold);
        words.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, size * u);
        words.setGravity(Gravity.CENTER);
        words.setMaxLines(key ? 1 : 2);
        words.setEllipsize(TextUtils.TruncateAt.END);
        words.setPadding(Math.round(18 * u), 0, Math.round(18 * u), 0);
        words.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        below = new TextView(app);
        below.setText(name);
        below.setTypeface(bold);
        below.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 24 * u);
        below.setGravity(Gravity.CENTER_HORIZONTAL);
        below.setSingleLine(true);
        below.setEllipsize(TextUtils.TruncateAt.END);
        below.setAlpha(0);
        below.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        face.addView(words, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
    }

    /** One tap is enough. Android itself would take the first one for the light alone. */
    @Override
    public boolean onTouchEvent(android.view.MotionEvent e) {
        if (e.getAction() == android.view.MotionEvent.ACTION_UP) {
            requestFocus();
            if (hold != null && e.getEventTime() - e.getDownTime() > 560) hold.run();
            else performClick();
        }
        return true;
    }

    boolean keyed() {
        return key;
    }

    void lay(float u, float w, float h) {
        int gap = Math.round(8 * u), iw = Math.round(w * u), ih = Math.round(h * u);
        addView(face, new LayoutParams(iw, ih));
        LayoutParams around = new LayoutParams(iw + gap * 2, ih + gap * 2);
        around.leftMargin = around.topMargin = -gap;
        ring.setAlpha(0);
        addView(ring, around);
        if (key) return;
        ring.bringToFront();
        LayoutParams low = new LayoutParams(iw, LayoutParams.WRAP_CONTENT);
        low.topMargin = ih + Math.round(20 * u);
        addView(below, low);
    }

    void dress(Look look, float u) {
        this.look = look;
        ground.setColor(bare ? 0 : key ? look.field & 0xffffff | 0xe6000000 : look.field);
        ground.setCornerRadius(look.round * u);
        GradientDrawable line = new GradientDrawable();
        line.setStroke(Math.round(4 * u), look.text);
        line.setCornerRadius((look.round + 8) * u);
        ring.setBackground(line);
        words.setTextColor(look.text);
        below.setTextColor(look.text);
        light(isFocused(), false);
    }

    /** A banner fills the tile. An icon stands on it alone, and its name is below. */
    void picture(Drawable d, boolean fills, float u) {
        sign = d;
        ImageView v = new ImageView(getContext());
        v.setImageDrawable(d.getConstantState() == null ? d : d.getConstantState().newDrawable().mutate());
        v.setScaleType(fills ? ImageView.ScaleType.CENTER_CROP : ImageView.ScaleType.FIT_CENTER);
        int side = Math.round(96 * u);
        face.addView(v, fills ? new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT) : new LayoutParams(side, side, Gravity.CENTER));
        words.setVisibility(GONE);
        if (past != null) past.bringToFront();
    }

    void mark(Drawable icon, float u) {
        mark(icon, u, 34);
    }

    void mark(Drawable icon, float u, float size) {
        int side = Math.round(size * u);
        icon.setBounds(0, 0, side, side);
        words.setCompoundDrawablesRelative(icon, null, null, null);
        words.setCompoundDrawablePadding(name.isEmpty() ? 0 : Math.round(14 * u));
        if (name.isEmpty()) words.setPadding(0, 0, 0, 0);
        LayoutParams middle = new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        words.setLayoutParams(middle);
    }

    void say(String text) {
        words.setText(text);
        setContentDescription(text);
    }

    /** A line of a list: its sign and its name where reading begins, and how it stands now at the other end. */
    void line(Drawable icon, String now, Typeface plain, float u) {
        line = true;
        int side = Math.round(36 * u);
        icon.setBounds(0, 0, side, side);
        words.setCompoundDrawablesRelative(icon, null, null, null);
        words.setCompoundDrawablePadding(Math.round(24 * u));
        words.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        words.setPaddingRelative(Math.round(30 * u), 0, Math.round((now.isEmpty() ? 130 : 300) * u), 0);
        state = new TextView(getContext());
        state.setTypeface(plain);
        state.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 26 * u);
        state.setSingleLine(true);
        state.setEllipsize(TextUtils.TruncateAt.END);
        state.setMaxWidth(Math.round(300 * u));
        state.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        state.setPaddingRelative(0, 0, Math.round(30 * u), 0);
        face.addView(state, new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.END | Gravity.CENTER_VERTICAL));
        state(now);
    }

    /** A line that says nothing at its end leaves all its room to the name. */
    void wide(float u) {
        words.setPaddingRelative(Math.round(24 * u), 0, Math.round(18 * u), 0);
        words.setCompoundDrawablePadding(Math.round(18 * u));
    }

    /** A long name in a small tile stays on one line. */
    void small(float size, float u) {
        words.setMaxLines(1);
        words.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, size * u);
    }

    void state(String now) {
        if (state == null) return;
        state.setText(now);
        setContentDescription(now.isEmpty() ? name : name + ", " + now);
    }

    /** How much of a film is gone, as a line at the foot of its poster. */
    void past(float part, int colour, float u, float w) {
        gone = part;
        past = new View(getContext());
        past.setBackgroundColor(colour);
        face.addView(past, new LayoutParams(Math.round(w * u * Math.min(1, gone)), Math.round(7 * u), Gravity.START | Gravity.BOTTOM));
    }

    private void light(boolean on, boolean soft) {
        if (look == null) return;
        if (key) {
            ground.setColor(on ? look.fill : bare ? 0 : look.field & 0xffffff | 0xe6000000);
            boolean here = under != null && Boolean.TRUE.equals(under.getTag());
            words.setTextColor(on ? look.on : bare && !here ? look.soft : look.text);
            if (under != null) under.setBackgroundColor(here && !on ? look.accent : 0);
            if (switched != null) switched.invalidate();
            if (bar != null) bar.setBackgroundColor(on ? look.on : look.accent);
            words.setCompoundDrawableTintList(ColorStateList.valueOf(on ? look.on : line ? look.accent : bare ? look.soft : look.text));
            if (state != null) state.setTextColor(on ? look.on : look.soft);
        }
        if (hung) return;
        float grown = on ? line ? 1.02f : key ? 1.04f : 1.07f : 1;
        long ms = soft ? 170 : 0;
        animate().scaleX(grown).scaleY(grown).setDuration(ms).setInterpolator(EASE).start();
        ring.animate().alpha(on ? 1 : 0).setDuration(soft ? 110 : 0).start();
        below.animate().alpha(on ? 1 : 0).setDuration(ms).start();
        setElevation(on ? 12 : 0);
    }

    @Override
    protected void onFocusChanged(boolean on, int way, android.graphics.Rect from) {
        super.onFocusChanged(on, way, from);
        light(on, true);
    }
}
