package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.RectF;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Thousands of things of one size, in rows, of which only those in sight are there. With one in each row it is a list. */
final class Wall extends Block {
    private final Pad pad;
    private final Pool pool;
    private final Frame ring;
    private final TreeMap<Integer, Cell> cells = new TreeMap<>();
    private final Runnable rest = this::slid;
    private final Glide down = new Glide(19, this::slid), spotX = new Glide(24, this::slid), spotY = new Glide(19, this::slid);

    Wall(Context c, Stage stage) {
        super(c, stage);
        pad = new Pad(c);
        addView(pad);
        pool = new Pool(pad);
        ring = new Frame(c);
        addView(ring);
    }

    @Override
    void take(Plan.Of next, boolean fresh) {
        String had = now() == null ? null : now().id;
        super.take(next, fresh);
        for (Integer i : cells.keySet().toArray(new Integer[0])) if (i >= next.total) pool.give(cells.remove(i));
        int n = next.items.size(), found = -1;
        for (int i = 0; i < n && had != null && !fresh; i++)
            if (next.items.get(i).id.equals(had)) {
                found = i;
                break;
            }
        int chosen = -1;
        for (int i = 0; i < n && chosen < 0; i++) if (next.items.get(i).chosen) chosen = i;
        lit = n == 0 ? -1 : found >= 0 ? found : fresh || had == null ? Math.max(0, chosen) : Math.min(Math.max(0, lit), n - 1);
        for (int i : cells.keySet()) put(cells.get(i), i);
        reach(false);
    }

    /** More of the same things, after the ones that are here. */
    void tail(int from, List<Item> items, int total) {
        if (of == null || from != of.items.size()) return;
        of.items.addAll(items);
        of.total = Math.max(total, of.items.size());
        for (int i : cells.keySet()) if (i >= from) put(cells.get(i), i);
        slid();
    }

    void one(Item it) {
        for (int i = 0; of != null && i < of.items.size(); i++)
            if (of.items.get(i).id.equals(it.id)) {
                of.items.set(i, it);
                Cell c = cells.get(i);
                if (c != null) put(c, i);
            }
    }

    private int rows() {
        return (of.total + of.cols - 1) / of.cols;
    }

    private int seen() {
        return Math.max(1, (int) ((of.h + of.gy + 1) / (of.ch + of.gy)));
    }

    private void put(Cell c, int i) {
        c.at = i;
        c.show(item(i), stage.skin);
        float x = (i % of.cols) * (of.cw + of.gx), y = (i / of.cols) * (of.ch + of.gy);
        int l = Math.round(stage.rtl ? of.w - x - of.cw : x), t = Math.round(y);
        c.layout(l, t, l + Math.round(of.cw), t + Math.round(of.ch));
        c.setPivotX(of.cw / 2);
        c.setPivotY(of.ch / 2);
        c.light(has && i == lit, false);
    }

    private void reach(boolean soft) {
        if (lit < 0) {
            ring.setVisibility(INVISIBLE);
            down.jump(0);
            return;
        }
        int row = lit / of.cols;
        float y = Math.max(0, Math.min(row - of.keep, rows() - seen())) * (of.ch + of.gy), x = (lit % of.cols) * (of.cw + of.gx), z = row * (of.ch + of.gy) - y;
        if (soft) {
            down.to(y, stage.pace);
            spotX.to(x, stage.pace);
            spotY.to(z, stage.pace);
        } else {
            spotX.at = spotX.to = x;
            spotY.at = spotY.to = z;
            spotX.stop();
            spotY.stop();
            down.jump(y);
        }
        ringed();
    }

    private void ringed() {
        Item it = item(lit);
        if (!has || it == null || !it.rings) {
            ring.setVisibility(INVISIBLE);
            return;
        }
        ring.around(it.w * it.zoom, it.h * it.zoom, it.r * it.zoom, stage.u, stage.skin);
        ring.setVisibility(VISIBLE);
        slid();
    }

    private void slid() {
        if (of == null || of.ch <= 0) return;
        pad.setTranslationY(-down.at);
        Item it = item(lit);
        if (it != null) {
            float x = spotX.at - it.w * (it.zoom - 1) / 2;
            ring.setTranslationX(stage.rtl ? of.w - x - it.w * it.zoom : x);
            ring.setTranslationY(spotY.at - it.h * (it.zoom - 1) / 2);
        }
        float step = of.ch + of.gy;
        int a0 = Math.max(0, (int) Math.floor((down.at - of.pad * stage.u) / step)) * of.cols, b0 = Math.min(of.total, ((int) Math.floor((down.at + of.h + of.pad * stage.u) / step) + 1) * of.cols);
        // One more row on each side is made ready before it is seen.
        int a = Math.max(0, a0 - of.cols), b = Math.min(of.total, b0 + of.cols), most = Math.max(2, (of.cols + 2) / 3);
        while (!cells.isEmpty() && (cells.firstKey() < a || a >= b)) pool.give(cells.pollFirstEntry().getValue());
        while (!cells.isEmpty() && cells.lastKey() >= b) pool.give(cells.pollLastEntry().getValue());
        boolean left = false, back = down.to < down.at;
        for (int k = a; k < b; k++) {
            int i = back ? b - 1 - (k - a) : k;
            if (cells.containsKey(i)) continue;
            if ((i < a0 || i >= b0) && most-- <= 0) {
                left = true;
                continue;
            }
            Cell c = pool.take();
            cells.put(i, c);
            put(c, i);
        }
        if (left) {
            removeCallbacks(rest);
            postOnAnimation(rest);
        }
        if (has && stage.pace > 0) {
            float lx = spotX.at / (of.cw + of.gx), ly = (spotY.at + down.at) / step;
            for (Map.Entry<Integer, Cell> e : cells.entrySet()) {
                int i = e.getKey();
                e.getValue().near(1 - (float) Math.hypot(lx - i % of.cols, ly - i / of.cols));
            }
        }
        if (of.items.size() < of.total && b + of.cols * 6 > of.items.size()) stage.more(of.id, of.items.size());
    }

    @Override
    Item item(int i) {
        return of != null && i >= 0 && i < of.items.size() ? of.items.get(i) : null;
    }

    @Override
    Cell cell(int i) {
        return cells.get(i);
    }

    @Override
    int move(int way) {
        if (lit < 0) return LEAVES;
        int col = lit % of.cols, to;
        if (way == START) {
            if (col == 0) return LEAVES;
            to = lit - 1;
        } else if (way == END) {
            if (col == of.cols - 1 || lit + 1 >= of.total) return LEAVES;
            to = lit + 1;
        } else if (way == UP) {
            if (lit < of.cols) return LEAVES;
            to = lit - of.cols;
        } else {
            if (lit / of.cols >= rows() - 1) return LEAVES;
            to = Math.min(of.total - 1, lit + of.cols);
        }
        // What has not come yet cannot be chosen; the light waits at the last one that has.
        if (to >= of.items.size()) return STAYS;
        set(to, true);
        return MOVED;
    }

    private void set(int to, boolean soft) {
        Cell was = cells.get(lit);
        boolean flows = soft && stage.pace > 0 && has;
        if (was != null) if (flows) was.mark(false);
        else was.light(false, soft);
        lit = to;
        reach(soft);
        Cell c = cells.get(lit);
        if (c != null) if (flows) c.mark(true);
        else c.light(has, soft);
    }

    @Override
    void calm() {
        if (lit < 0) return;
        for (Map.Entry<Integer, Cell> e : cells.entrySet()) e.getValue().light(has && e.getKey() == lit, true);
        reach(true);
    }

    @Override
    float pace(int way) {
        return Belt.pace((way == UP || way == DOWN ? of.ch : of.cw) / stage.u);
    }

    @Override
    boolean enter(RectF from, int way) {
        if (of == null || of.items.isEmpty()) return false;
        int to = Math.max(0, lit);
        // From above it comes to the first row that is in sight, over against where it was.
        if (from != null && of.cols > 1 && (way == DOWN || way == UP)) {
            float least = Float.MAX_VALUE;
            RectF r = new RectF();
            int row = Math.round(down.to / (of.ch + of.gy)) + (way == UP ? seen() - 1 : 0);
            for (int c = 0; c < of.cols; c++) {
                int i = row * of.cols + c;
                Cell cell = cells.get(i);
                if (cell == null || i >= of.items.size()) continue;
                spot(cell, r);
                float far = Math.abs(r.centerX() - from.centerX());
                if (far < least) {
                    least = far;
                    to = i;
                }
            }
        }
        set(to, true);
        return true;
    }

    @Override
    boolean go(String id, boolean soft) {
        for (int i = 0; of != null && i < of.items.size(); i++)
            if (of.items.get(i).id.equals(id)) {
                set(i, soft);
                return true;
            }
        return false;
    }

    @Override
    void places(List<RectF> to) {
        for (Cell c : cells.values()) {
            if (c.item == null) continue;
            RectF r = new RectF();
            spot(c, r);
            if (r.centerY() > getTop() && r.centerY() < getBottom()) to.add(r);
        }
    }

    @Override
    void light(boolean on, boolean soft) {
        has = on;
        Cell c = cells.get(lit);
        if (c != null) {
            c.light(on, soft);
        }
        ringed();
    }

    @Override
    void rest() {
        removeCallbacks(rest);
        down.stop();
        spotX.stop();
        spotY.stop();
        for (Cell c : cells.values()) c.drop();
    }
}
