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
        LayoutParams low = new LayoutParams(iw, LayoutParams.WRAP_CONTENT);
        low.topMargin = ih + Math.round(20 * u);
        addView(below, low);
    }

    void dress(Look look, float u) {
        this.look = look;
        ground.setColor(key ? look.field & 0xffffff | 0xd8000000 : look.field);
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
        int side = Math.round(34 * u);
        icon.setBounds(0, 0, side, side);
        words.setCompoundDrawablesRelative(icon, null, null, null);
        words.setCompoundDrawablePadding(Math.round(14 * u));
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
        words.setPaddingRelative(Math.round(30 * u), 0, Math.round(300 * u), 0);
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
            ground.setColor(on ? look.fill : look.field & 0xffffff | 0xd8000000);
            words.setTextColor(on ? look.on : look.text);
            words.setCompoundDrawableTintList(ColorStateList.valueOf(on ? look.on : line ? look.accent : look.text));
            if (state != null) state.setTextColor(on ? look.on : look.soft);
        }
        float grown = on ? line ? 1.02f : key ? 1.04f : 1.09f : 1;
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
