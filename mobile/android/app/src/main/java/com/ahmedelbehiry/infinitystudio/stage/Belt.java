package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.RectF;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** A row that glides under the light. Only what is in sight, and a little on each side, is there at all. */
final class Belt extends Block {
    private final Pad pad;
    private final Pool pool;
    private final Frame ring;
    private final Cell head;
    private final TreeMap<Integer, Cell> cells = new TreeMap<>();
    private final Glide along = new Glide(19, this::slid), spot = new Glide(19, this::slid);
    private float[] at = {0};
    private boolean awake = true, urgent = true;
    private final Runnable rest = this::slid;
    /** How far from the start of the screen the row begins, when it stands in a stack. */
    float home = -1;

    Belt(Context c, Stage stage) {
        super(c, stage);
        head = new Cell(c, pics);
        addView(head);
        pad = new Pad(c);
        addView(pad);
        pool = new Pool(pad);
        ring = new Frame(c);
        addView(ring);
    }

    @Override
    void take(Plan.Of next, boolean fresh) {
        String had = lit >= 0 && item(lit) != null ? item(lit).id : null;
        super.take(next, fresh);
        head.setVisibility(next.head == null ? INVISIBLE : VISIBLE);
        if (next.head != null) {
            Item h = next.head;
            head.show(h, stage.skin);
            int x = Math.round(stage.rtl ? next.w - h.x - h.w : h.x), y = Math.round(h.y);
            head.layout(x, y, x + Math.round(h.w), y + Math.round(h.h));
        }
        int n = next.items.size(), found = -1, chosen = -1;
        at = new float[n + 1];
        for (int i = 0; i < n; i++) {
            Item it = next.items.get(i);
            at[i + 1] = at[i] + it.w + next.gx;
            if (it.chosen && chosen < 0) chosen = i;
            if (had != null && !it.id.isEmpty() && it.id.equals(had)) found = i;
        }
        lit = n == 0 ? -1 : found >= 0 ? found : fresh || had == null ? Math.max(0, chosen) : Math.min(Math.max(0, lit), n - 1);
        for (Integer i : cells.keySet().toArray(new Integer[0])) if (i >= n) pool.give(cells.remove(i));
        for (int i : cells.keySet()) put(cells.get(i), i);
        reach(false);
    }

    private void put(Cell c, int i) {
        Item it = of.items.get(i);
        c.at = i;
        c.show(it, stage.skin);
        int x = Math.round(stage.rtl ? of.w - at[i] - it.w : at[i]), y = Math.round(it.y + of.tall);
        c.layout(x, y, x + Math.round(it.w), y + Math.round(it.h));
        c.setPivotX(it.w / 2);
        c.setPivotY(it.h / 2);
        c.light(has && i == lit, false);
    }

    /** Rows far from the light hold nothing. */
    void wake(boolean on) {
        if (awake == on) return;
        awake = on;
        slid();
    }

    /** The row that the light is on has all of its things at once. The next ones get theirs one after the other. */
    void urgent(boolean on) {
        if (urgent == on) return;
        urgent = on;
        if (on) slid();
    }

    /** Where the row stands so that the chosen one is under the light. A row that is short does not move. */
    private float want() {
        if (lit < 0) return 0;
        float whole = at[at.length - 1] - of.gx;
        if (whole <= of.w || of.still) return Math.max(0, Math.min(of.still ? at[lit] + of.items.get(lit).w - of.w + (lit < of.items.size() - 1 ? of.w * 0.2f : 0) : 0, Math.max(0, whole - of.w)));
        return at[lit];
    }

    private void reach(boolean soft) {
        if (lit < 0) {
            ring.setVisibility(INVISIBLE);
            along.jump(0);
            return;
        }
        float to = want();
        if (soft) {
            along.to(to, stage.pace);
            spot.to(at[lit] - to, stage.pace);
        } else {
            spot.at = spot.to = at[lit] - to;
            along.jump(to);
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
        ring.setTranslationY(of.tall + it.y - it.h * (it.zoom - 1) / 2);
        ring.setVisibility(VISIBLE);
        slid();
    }

    private void slid() {
        if (of == null) return;
        pad.setTranslationX(stage.rtl ? along.at : -along.at);
        Item it = item(lit);
        if (it != null) {
            float x = spot.at - it.w * (it.zoom - 1) / 2;
            ring.setTranslationX(stage.rtl ? of.w - x - it.w * it.zoom : x);
        }
        int n = of.items.size();
        float way = home < 0 ? of.x : home;
        // To the start there is the edge of the screen a little way off, and to the end there is the whole of it.
        float from = along.at - way - 40 * stage.u, to = along.at + stage.wide - way + 420 * stage.u;
        int a = 0;
        while (a < n && at[a + 1] < from) a++;
        int b = a;
        while (b < n && at[b] < to) b++;
        if (!awake) b = a = 0;
        while (!cells.isEmpty() && (cells.firstKey() < a || a == b)) pool.give(cells.pollFirstEntry().getValue());
        while (!cells.isEmpty() && cells.lastKey() >= b) pool.give(cells.pollLastEntry().getValue());
        // What is in sight comes at once. What is not seen yet comes two at a time, so that no frame has much to do.
        float edge = along.at + stage.wide - way;
        int most = 2;
        boolean left = false;
        for (int i = a; i < b; i++)
            if (!cells.containsKey(i)) {
                if ((!urgent || at[i] > edge) && most-- <= 0) {
                    left = true;
                    break;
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
            float light = along.at + spot.at;
            for (Map.Entry<Integer, Cell> e : cells.entrySet()) {
                int i = e.getKey();
                e.getValue().near(1 - Math.abs(light - at[i]) / Math.max(1, at[i + 1] - at[i]));
            }
        }
        if (has && of.total > of.from + n && b > n - 12) stage.more(of.id, n);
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
        if (way == UP || way == DOWN || lit < 0) return LEAVES;
        int to = lit + (way == END ? 1 : -1);
        while (to >= 0 && to < of.items.size() && of.items.get(to).still) to += way == END ? 1 : -1;
        if (to < 0) return LEAVES;
        if (to >= of.items.size()) return of.to != null && of.to.has("end") ? LEAVES : STAYS;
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

    /** The wider the things, the longer the step: the eye must be able to follow. */
    @Override
    float pace(int way) {
        Item it = now();
        return it == null ? 0.12f : pace(it.w / stage.u);
    }

    static float pace(float wide) {
        return Math.max(0.095f, Math.min(0.2f, 0.06f + wide / 2600));
    }

    @Override
    boolean enter(RectF from, int way) {
        if (of == null || of.items.isEmpty()) return false;
        int to = lit < 0 ? 0 : lit;
        for (int i = 0; i < of.items.size(); i++) if (of.items.get(i).chosen) to = i;
        if (of.near && from != null) {
            float least = Float.MAX_VALUE;
            RectF r = new RectF();
            for (int i : cells.keySet()) {
                spot(cells.get(i), r);
                float far = Math.abs(r.centerX() - from.centerX());
                if (r.left >= -1 && r.right <= stage.wide + 1 && far < least) {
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
            RectF r = new RectF();
            spot(c, r);
            if (r.right > 0 && r.left < stage.wide) to.add(r);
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
        along.stop();
        spot.stop();
        for (Cell c : cells.values()) c.drop();
    }
}
