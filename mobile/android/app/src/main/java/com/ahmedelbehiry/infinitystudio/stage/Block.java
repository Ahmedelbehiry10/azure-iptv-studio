package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.View;
import android.view.ViewGroup;

import java.util.ArrayList;
import java.util.List;

/** A part of a page that holds things, and knows which of them is chosen. */
abstract class Block extends ViewGroup {
    static final int UP = 0, DOWN = 1, START = 2, END = 3;

    /** What came of a press of an arrow: it moved, or it must go to another part, or it stays here. */
    static final int MOVED = 0, LEAVES = 1, STAYS = 2;

    final Stage stage;
    final Pics pics;
    Plan.Of of;
    /** The chosen one, whether the light is on this part now or not. */
    int lit = -1;
    boolean has;
    /** It stands in another part, and not on the page itself. */
    boolean inside;

    Block(Context c, Stage stage) {
        super(c);
        this.stage = stage;
        this.pics = stage.pics;
        setClipChildren(false);
        setClipToPadding(false);
        setLayoutDirection(LAYOUT_DIRECTION_LTR);
    }

    /** Takes what is told of it now. What is already seen stays, and so does the chosen one if it is still there. */
    void take(Plan.Of next, boolean fresh) {
        of = next;
        int x = Math.round(stage.rtl ? (inside ? next.w : stage.wide) - next.x - next.w : next.x), y = Math.round(next.y);
        layout(x, y, x + Math.round(next.w), y + Math.round(next.h));
        if (next.clip) {
            int side = Math.round(60 * stage.u), end = Math.round(next.pad * stage.u);
            setClipBounds(new Rect(-side, -end, getWidth() + side, getHeight() + end));
        } else setClipBounds(null);
    }

    abstract Item item(int at);

    abstract Cell cell(int at);

    abstract int move(int way);

    /** The light comes to this part, near to where it was before. */
    abstract boolean enter(RectF from, int way);

    abstract boolean go(String id, boolean soft);

    /** Adds the places on the whole screen of what may be chosen. */
    abstract void places(List<RectF> to);

    abstract void light(boolean on, boolean soft);

    abstract void rest();

    /** The arrow was let go: what flowed comes to rest where the light is. */
    void calm() {
        if (has) light(true, true);
    }

    /** How long one step takes while an arrow is held. */
    float pace(int way) {
        return 0.11f;
    }

    Item now() {
        return lit < 0 ? null : item(lit);
    }

    RectF spot() {
        Cell c = lit < 0 ? null : cell(lit);
        RectF r = new RectF();
        if (c != null) spot(c, r);
        else r.set(getLeft(), getTop(), getRight(), getBottom());
        return r;
    }

    /** Where a thing is on the page. */
    void spot(View v, RectF r) {
        r.set(0, 0, v.getWidth(), v.getHeight());
        View x = v;
        while (x != stage && x != null) {
            r.offset(x.getLeft() + x.getTranslationX(), x.getTop() + x.getTranslationY());
            x = x.getParent() instanceof View ? (View) x.getParent() : null;
        }
    }

    @Override
    protected void onMeasure(int w, int h) {
        setMeasuredDimension(MeasureSpec.getSize(w), MeasureSpec.getSize(h));
    }

    /** Everything here has its place from the plan. */
    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
    }

    @Override
    public boolean hasOverlappingRendering() {
        return false;
    }

    /** A bare holder of things, that is moved as one. */
    static final class Pad extends ViewGroup {
        Pad(Context c) {
            super(c);
            setClipChildren(false);
            setClipToPadding(false);
            setLayoutDirection(LAYOUT_DIRECTION_LTR);
        }

        @Override
        protected void onLayout(boolean changed, int l, int t, int r, int b) {
        }

        /** One more thing without the whole screen being laid out again for it. */
        void join(View v) {
            addViewInLayout(v, -1, new LayoutParams(0, 0), true);
        }

        @Override
        public boolean hasOverlappingRendering() {
            return false;
        }
    }

    /** Things that have no place any more, kept for the next ones that come. */
    final class Pool {
        private final ArrayList<Cell> free = new ArrayList<>();
        private final Pad pad;

        Pool(Pad pad) {
            this.pad = pad;
        }

        Cell take() {
            Cell c;
            if (free.isEmpty()) {
                c = new Cell(getContext(), pics);
                Cell made = c;
                c.setOnClickListener(v -> stage.tapped(Block.this, made));
                pad.join(c);
            } else c = free.remove(free.size() - 1);
            c.setVisibility(VISIBLE);
            return c;
        }

        void give(Cell c) {
            c.rest();
            free.add(c);
        }
    }
}
