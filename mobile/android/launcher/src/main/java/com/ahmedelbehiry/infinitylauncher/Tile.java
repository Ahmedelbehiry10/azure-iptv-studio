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
    private final FrameLayout face;
    private final Edge edge = new Edge();
    private final TextView words;
    private final TextView below;
    private final GradientDrawable ground = new GradientDrawable();
    private Look look;
    private final boolean key;
    private boolean bare, hung, here, named;
    /** The ground of an app whose sign brings none. */
    private int[] coat;
    private float high, unit = 1;
    private View bar;
    private ImageView thumb;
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
            pen.setColor(yes ? look.gold : (lit ? look.on : look.text) & 0xffffff | 0x48000000);
            c.drawRoundRect(0, 0, w, h, r, r, pen);
            pen.setColor(0xffffffff);
            boolean end = yes != (getLayoutDirection() == LAYOUT_DIRECTION_RTL);
            c.drawCircle(end ? w - r : r, r, r - 5 * u, pen);
        }
    }

    /** The thin line round a card, and the light that runs over it once when it is lit. */
    private final class Edge extends android.graphics.drawable.Drawable {
        private final android.graphics.Paint pen = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG), light = new android.graphics.Paint();
        private float part = 1, wide;
        private android.animation.ValueAnimator going;

        void run() {
            if (going == null) {
                going = android.animation.ValueAnimator.ofFloat(0, 1).setDuration(720);
                going.setInterpolator(new android.view.animation.DecelerateInterpolator());
                going.addUpdateListener(a -> {
                    part = (float) a.getAnimatedValue();
                    invalidateSelf();
                });
            }
            going.cancel();
            going.setStartDelay(50);
            going.start();
        }

        @Override
        public void draw(android.graphics.Canvas c) {
            float w = getBounds().width(), h = getBounds().height(), half = 0.75f * unit;
            if (part > 0 && part < 1) {
                float band = w * 0.36f;
                if (wide != band) {
                    wide = band;
                    light.setShader(new android.graphics.LinearGradient(0, 0, band, 0, new int[]{0x00ffffff, 0x47ffffff, 0x00ffffff}, null, android.graphics.Shader.TileMode.CLAMP));
                }
                c.save();
                c.translate(-band - h * 0.3f + (w + band * 2 + h * 0.3f) * part, 0);
                c.skew(-0.28f, 0);
                c.drawRect(0, 0, band, h, light);
                c.restore();
            }
            if (look == null) return;
            pen.setStyle(android.graphics.Paint.Style.STROKE);
            pen.setStrokeWidth(1.5f * unit);
            pen.setColor(look.line());
            c.drawRoundRect(half, half, w - half, h - half, round(), round(), pen);
        }

        @Override
        public void setAlpha(int a) {
        }

        @Override
        public void setColorFilter(android.graphics.ColorFilter f) {
        }

        @Override
        @SuppressWarnings("deprecation")
        public int getOpacity() {
            return android.graphics.PixelFormat.TRANSLUCENT;
        }
    }

    /** Keys are round at their ends, lines and cards are not. */
    private float round() {
        return key && (!line || bare) ? high / 2 : (key ? 22 : look.round) * unit;
    }

    /** It gives way under the finger. */
    void press() {
        face.animate().scaleX(0.95f).scaleY(0.95f).setDuration(80).withEndAction(() -> face.animate().scaleX(1).scaleY(1).setDuration(160).setInterpolator(EASE).start()).start();
    }

    /** Nothing lies further on that side. */
    void bump(int x, int y) {
        face.animate().translationX(x * 14 * unit).translationY(y * 9 * unit).setDuration(90).withEndAction(() -> face.animate().translationX(0).translationY(0).setDuration(200).setInterpolator(EASE).start()).start();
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
        if (on && !glows) edge.run();
        glows = on;
        rise(on);
    }

    private boolean glows;

    /** Cards stand a little over the page, and what is lit stands higher. */
    private void rise(boolean on) {
        if (!key && look != null) face.setElevation((on ? 26 : look.pale() ? 5 : 0) * unit);
    }

    /** Its name is always under it. */
    Tile named() {
        named = true;
        return this;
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

    /** The page that is open, or the part of a list that is shown. */
    void here(boolean yes) {
        here = yes;
    }

    /** The one that is chosen among several. */
    void chosen(int colour, float u) {
        ground.setStroke(Math.round(2.5f * u), colour);
    }

    void level(float part, float u, float w) {
        if (bar == null) {
            bar = new View(getContext());
            face.addView(bar, new LayoutParams(Math.round(w * u), Math.round(6 * u), Gravity.START | Gravity.BOTTOM));
        }
        bar.setBackgroundColor(look.gold);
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

    /** A film that was begun: its whole poster where reading begins, its name beside it, and how far it went. */
    void story(String title, String small, float part, Typeface bold, Typeface plain, float u, float w, float h) {
        words.setVisibility(GONE);
        below.setText("");
        thumb = new ImageView(getContext());
        thumb.setBackgroundColor(0x14808080);
        face.addView(thumb, new LayoutParams(Math.round(110 * u), LayoutParams.MATCH_PARENT, Gravity.START));
        android.widget.LinearLayout side = new android.widget.LinearLayout(getContext());
        side.setOrientation(android.widget.LinearLayout.VERTICAL);
        side.setGravity(Gravity.CENTER_VERTICAL);
        side.setPaddingRelative(Math.round(20 * u), 0, Math.round(22 * u), 0);
        for (int i = 0; i < 2; i++) {
            TextView t = new TextView(getContext());
            t.setText(i == 0 ? title : small);
            t.setTypeface(i == 0 ? bold : plain);
            t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, (i == 0 ? 26 : 20) * u);
            t.setMaxLines(i == 0 ? 2 : 1);
            t.setIncludeFontPadding(false);
            t.setTextAlignment(TEXT_ALIGNMENT_VIEW_START);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
            android.widget.LinearLayout.LayoutParams at = new android.widget.LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT);
            t.setPadding(0, 0, 0, Math.round(6 * u));
            side.addView(t, at);
            if (i == 0) lead = t;
            else tail = t;
        }
        gone = new Gone(getContext(), part);
        android.widget.LinearLayout.LayoutParams at = new android.widget.LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, Math.round(6 * u));
        at.topMargin = Math.round(9 * u);
        side.addView(gone, at);
        LayoutParams rest = new LayoutParams(Math.round((w - 110) * u), LayoutParams.MATCH_PARENT, Gravity.END);
        face.addView(side, rest);
        setContentDescription(title + ", " + small);
    }

    private TextView lead, tail;
    private Gone gone;

    /** How much of a film is gone. */
    static final class Gone extends View {
        private final android.graphics.Paint pen = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        private float part;
        int ground, colour;

        Gone(Context app, float part) {
            super(app);
            this.part = part;
        }

        void part(float p) {
            part = p;
            invalidate();
        }

        @Override
        protected void onDraw(android.graphics.Canvas c) {
            float w = getWidth(), h = getHeight(), to = Math.max(h, w * Math.max(0, Math.min(1, part)));
            pen.setColor(ground);
            c.drawRoundRect(0, 0, w, h, h / 2, h / 2, pen);
            if (part <= 0) return;
            pen.setColor(colour);
            boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
            c.drawRoundRect(rtl ? w - to : 0, 0, rtl ? w : to, h, h / 2, h / 2, pen);
        }
    }

    /** The poster of that film, cut a little at its foot and never through the faces. */
    void film(android.graphics.Bitmap b, float u, float h) {
        if (thumb == null) return;
        float w = 110 * u, scale = Math.max(w / b.getWidth(), h * u / b.getHeight());
        android.graphics.Matrix m = new android.graphics.Matrix();
        m.setScale(scale, scale);
        m.postTranslate((w - b.getWidth() * scale) / 2, (h * u - b.getHeight() * scale) * 0.2f);
        thumb.setScaleType(ImageView.ScaleType.MATRIX);
        thumb.setImageMatrix(m);
        thumb.setImageBitmap(b);
        thumb.setAlpha(0f);
        thumb.animate().alpha(1).setDuration(260).start();
    }

    /** An app that brings a small sign and no banner: its sign and its name, on a ground of its own colour. */
    void app(Drawable icon, int[] coat, boolean white, float u) {
        this.coat = coat;
        sign = icon;
        android.widget.LinearLayout in = new android.widget.LinearLayout(getContext());
        in.setGravity(Gravity.CENTER);
        in.setPadding(Math.round(16 * u), 0, Math.round(16 * u), 0);
        ImageView v = new ImageView(getContext());
        Drawable d = icon.getConstantState() == null ? icon : icon.getConstantState().newDrawable().mutate();
        if (white) d.setTint(0xffffffff);
        v.setImageDrawable(d);
        int side = Math.round((white ? 38 : 62) * u);
        in.addView(v, side, side);
        TextView t = new TextView(getContext());
        t.setText(name);
        t.setTypeface(words.getTypeface());
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, (name.length() > 9 ? 23 : 26) * u);
        t.setTextColor(0xffffffff);
        t.setIncludeFontPadding(false);
        t.setMaxLines(name.indexOf(' ') > 0 ? 2 : 1);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        t.setPaddingRelative(Math.round(12 * u), 0, 0, 0);
        in.addView(t, new android.widget.LinearLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT));
        face.addView(in, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        words.setVisibility(GONE);
    }

    /** The app that this screen belongs to. */
    void own(Drawable logo, float u) {
        coat = new int[]{0xff000000, 0xff000000};
        sign = logo;
        ImageView v = new ImageView(getContext());
        v.setImageDrawable(logo);
        v.setScaleType(ImageView.ScaleType.FIT_XY);
        face.addView(v, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        words.setVisibility(GONE);
    }

    int coat() {
        return coat == null ? 0 : coat[0];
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
        words = new TextView(app);
        words.setText(name);
        words.setTypeface(bold);
        words.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, Look.size(size) * u);
        words.setGravity(Gravity.CENTER);
        words.setMaxLines(key ? 1 : 2);
        words.setEllipsize(TextUtils.TruncateAt.END);
        words.setPadding(Math.round(18 * u), 0, Math.round(18 * u), 0);
        words.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        below = new TextView(app);
        below.setText(name);
        below.setTypeface(bold);
        below.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 23 * u);
        below.setGravity(Gravity.CENTER_HORIZONTAL);
        below.setSingleLine(true);
        below.setEllipsize(TextUtils.TruncateAt.END);
        below.setAlpha(0);
        below.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        face.addView(words, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
    }

    /** A line that begins with a foreign name still begins where the others do. */
    @Override
    public void onRtlPropertiesChanged(int way) {
        super.onRtlPropertiesChanged(way);
        if (line) words.setTextDirection(way == LAYOUT_DIRECTION_RTL ? TEXT_DIRECTION_RTL : TEXT_DIRECTION_LTR);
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
        int iw = Math.round(w * u), ih = Math.round(h * u);
        unit = u;
        high = ih;
        addView(face, new LayoutParams(iw, ih));
        if (key) return;
        LayoutParams low = new LayoutParams(iw, LayoutParams.WRAP_CONTENT);
        low.topMargin = ih + Math.round(18 * u);
        addView(below, low);
    }

    private void slope(int from, int to) {
        ground.setOrientation(GradientDrawable.Orientation.TL_BR);
        ground.setColors(new int[]{from, to});
    }

    /** By night a card has a little light at its upper edge. */
    private void calm(int colour) {
        if (colour == look.field && look.top != colour) slope(look.top, colour);
        // A plain colour alone would leave the light of a chosen key where it was.
        else slope(colour, colour);
    }

    void dress(Look look, float u) {
        this.look = look;
        unit = u;
        if (coat != null) {
            ground.setOrientation(GradientDrawable.Orientation.TL_BR);
            ground.setColors(coat);
        } else calm(bare ? 0 : key && !line ? Look.mix(look.night, look.text, 0.12f) : look.field);
        ground.setCornerRadius(round());
        if (!bare && (line || !key)) face.setForeground(edge);
        words.setTextColor(look.text);
        if (lead != null) {
            lead.setTextColor(look.text);
            tail.setTextColor(look.soft);
            gone.ground = Look.mix(look.field, look.text, 0.13f);
            gone.colour = look.gold;
        }
        rise(isFocused());
        light(isFocused(), false);
    }

    /** A banner fills the tile. */
    void picture(Drawable d) {
        sign = d;
        ImageView v = new ImageView(getContext());
        v.setImageDrawable(d.getConstantState() == null ? d : d.getConstantState().newDrawable().mutate());
        v.setScaleType(ImageView.ScaleType.CENTER_CROP);
        face.addView(v, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        words.setVisibility(GONE);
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

    void state(String now) {
        if (state == null) return;
        state.setText(now);
        setContentDescription(now.isEmpty() ? name : name + ", " + now);
    }

    private void light(boolean on, boolean soft) {
        if (look == null) return;
        if (key) {
            int calm = bare ? line && here ? look.field : 0 : line ? look.field : Look.mix(look.night, look.text, 0.12f);
            if (on) slope(look.lit, look.lit2);
            else calm(calm);
            words.setTextColor(on ? look.on : bare && !here ? look.soft : look.text);
            if (switched != null) switched.invalidate();
            words.setCompoundDrawableTintList(ColorStateList.valueOf(on ? look.on : line && !bare ? look.accent : bare && line && !here ? look.soft : look.text));
            if (state != null) state.setTextColor(on ? look.on : look.soft);
        } else {
            below.setAlpha(named ? 1 : 0);
            below.setTextColor(on ? look.text : look.soft);
        }
        if (hung) return;
        float grown = on ? line ? 1.018f : key ? 1.05f : 1.07f : 1;
        animate().scaleX(grown).scaleY(grown).setDuration(soft ? 180 : 0).setInterpolator(EASE).start();
        setElevation(on ? 12 : 0);
        rise(on);
        if (on && soft && !key) edge.run();
    }

    @Override
    protected void onFocusChanged(boolean on, int way, android.graphics.Rect from) {
        super.onFocusChanged(on, way, from);
        light(on, true);
    }
}
