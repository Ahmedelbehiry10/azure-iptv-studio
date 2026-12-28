package com.ahmedelbehiry.infinitylauncher;

import android.animation.ValueAnimator;
import android.content.Context;
import android.os.SystemClock;
import android.view.Choreographer;
import android.view.Gravity;
import android.widget.FrameLayout;

import java.util.ArrayList;
import java.util.List;

/** The apps under the display, on a belt without an end: it turns to either side, and the one in the middle is the one that opens. */
final class Belt extends FrameLayout {
    private static final int W = 236, H = 133, STEP = 262, SEEN = 5;
    private final float u;
    private final int way;
    private List<Tile> tiles = new ArrayList<>();
    private int count, at;
    private float stands, up;
    private ValueAnimator rising;
    /** How many apps go by in a second while an arrow is held, and how quickly the belt comes to rest. */
    private static final float PACE = 7.5f, QUICK = 19;
    private final Choreographer.FrameCallback step = this::step;
    private float speed;
    private int held;
    private long heard, last;
    private boolean runs;
    Runnable lit, open;

    Belt(Context app, float u, boolean rtl) {
        super(app);
        this.u = u;
        way = rtl ? -1 : 1;
        setClipChildren(false);
        setFocusable(true);
        setFocusableInTouchMode(true);
        setDefaultFocusHighlightEnabled(false);
        setOnClickListener(v -> open.run());
    }

    /** `made` holds the same apps several times over, when they are too few to fill the belt. */
    void fill(List<Tile> made, int count, Look look, int at) {
        removeAllViews();
        tiles = made;
        this.count = count;
        this.at = at;
        stands = at;
        for (Tile t : tiles) {
            t.hung();
            t.lay(u, W, H);
            t.dress(look, u);
            addView(t, new LayoutParams(Math.round(W * u), Math.round(H * u), Gravity.TOP | Gravity.LEFT));
        }
        place();
    }

    static int times(int count) {
        return Math.max(1, (int) Math.ceil((SEEN * 2 + 2) / (double) count));
    }

    static float width() {
        return W;
    }

    static float height() {
        return H;
    }

    /** Which app stands in the middle. */
    int now() {
        return Math.floorMod(at, count);
    }

    Tile middle() {
        return tiles.get(Math.floorMod(at, tiles.size()));
    }

    private void place() {
        int n = tiles.size();
        float middle = (1920 - W) / 2f * u;
        for (int i = 0; i < n; i++) {
            float d = (i - stands) % n;
            if (d < -n / 2f) d += n;
            if (d >= n / 2f) d -= n;
            float far = Math.abs(d);
            Tile t = tiles.get(i);
            if (far > SEEN) {
                t.setVisibility(INVISIBLE);
                continue;
            }
            t.setVisibility(VISIBLE);
            t.setTranslationX(middle + way * d * STEP * u);
            float size = 1 + 0.08f * up * Math.max(0, 1 - far);
            t.setScaleX(size);
            t.setScaleY(size);
            t.setElevation(far < 0.5f ? 8 * u : 0);
        }
    }

    private void light() {
        for (int i = 0; i < tiles.size(); i++) tiles.get(i).glow(isFocused() && i == Math.floorMod(at, tiles.size()));
        setContentDescription(middle().name);
    }

    /** The person reads towards `by`. */
    void turn(int by) {
        at += by;
        held = 0;
        go();
        light();
        if (lit != null) lit.run();
    }

    /** An arrow that is held: the belt runs at one even pace, whatever pace the remote speaks at. */
    void hold(int by) {
        heard = SystemClock.uptimeMillis();
        if (held == by) return;
        held = by;
        go();
    }

    boolean held() {
        return held != 0;
    }

    /** It was let go, and comes softly to rest at the next app. */
    void free() {
        if (held == 0) return;
        at = (int) (held > 0 ? Math.ceil(stands + 0.15f) : Math.floor(stands - 0.15f));
        held = 0;
        light();
        go();
        if (lit != null) lit.run();
    }

    private void go() {
        if (!ValueAnimator.areAnimatorsEnabled()) {
            if (held != 0) at += held;
            held = 0;
            stands = at;
            light();
            place();
            return;
        }
        if (runs) return;
        runs = true;
        last = 0;
        Choreographer.getInstance().postFrameCallback(step);
    }

    private void step(long now) {
        if (!runs) return;
        float real = last == 0 ? 1 / 60f : (now - last) / 1e9f;
        last = now;
        // Some remotes lose the word that the key went up.
        if (held != 0 && SystemClock.uptimeMillis() - heard > 420) free();
        if (held != 0) {
            float past = Math.min(0.1f, real);
            speed += (held * PACE - speed) * (1 - (float) Math.exp(-7 * past));
            stands += speed * past;
            int by = Math.round(stands);
            if (by != at) {
                at = by;
                light();
            }
        } else {
            float past = Math.min(0.034f, real), far = stands - at, e = (float) Math.exp(-QUICK * past), c = (speed + QUICK * far) * past;
            stands = at + (far + c) * e;
            speed = (speed - QUICK * c) * e;
            if (Math.abs(stands - at) < 0.002f && Math.abs(speed) < 0.05f) {
                stands = at;
                speed = 0;
                runs = false;
            }
        }
        place();
        if (runs) Choreographer.getInstance().postFrameCallback(step);
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        Choreographer.getInstance().removeFrameCallback(step);
        runs = false;
    }

    /** The one in the middle is carried on by the hand, and its neighbour takes its place. */
    void carry(int by) {
        int from = now(), to = from + by;
        for (int c = 0; c < tiles.size() / count; c++) java.util.Collections.swap(tiles, c * count + from, c * count + to);
        turn(by);
    }

    /** Lifted out of the belt while it is being moved. */
    void lift(boolean up) {
        middle().animate().translationY(up ? -20 * u : 0).setDuration(160).start();
    }

    @Override
    protected void onFocusChanged(boolean on, int way, android.graphics.Rect from) {
        super.onFocusChanged(on, way, from);
        light();
        if (rising != null) rising.cancel();
        rising = ValueAnimator.ofFloat(up, on ? 1 : 0).setDuration(200);
        rising.addUpdateListener(a -> {
            up = (float) a.getAnimatedValue();
            place();
        });
        rising.start();
        if (on && lit != null) lit.run();
    }

    /** One tap on an app at the side brings it to the middle, and one on the middle opens it. */
    @Override
    public boolean onInterceptTouchEvent(android.view.MotionEvent e) {
        return true;
    }

    @Override
    public boolean onTouchEvent(android.view.MotionEvent e) {
        if (e.getAction() != android.view.MotionEvent.ACTION_UP) return true;
        requestFocus();
        int by = Math.round((e.getX() - 960 * u) / (STEP * u)) * way;
        if (by == 0) performClick();
        else turn(by);
        return true;
    }
}
