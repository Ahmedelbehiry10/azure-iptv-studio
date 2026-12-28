package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.RectF;

import java.util.ArrayList;
import java.util.List;

/** Things that stand anywhere: words, keys, cards, forms. If they are taller than their part, they go up and down with the light. */
final class Free extends Block {
    private final Pad pad;
    private final List<Cell> cells = new ArrayList<>();
    private final Pool pool;
    private final Frame ring;
    private final Glide down = new Glide(20, this::slid);
    private float tall;

    Free(Context c, Stage stage) {
        super(c, stage);
        pad = new Pad(c);
        addView(pad);
        pool = new Pool(pad);
        ring = new Frame(c);
        pad.addView(ring);
    }

    private void slid() {
        pad.setTranslationY(-down.at);
    }

    @Override
    void take(Plan.Of next, boolean fresh) {
        String had = of == null || lit < 0 || lit >= of.items.size() ? null : of.items.get(lit).id;
        super.take(next, fresh);
        while (cells.size() > next.items.size()) pool.give(cells.remove(cells.size() - 1));
        tall = 0;
        int found = -1, chosen = -1, first = -1;
        for (int i = 0; i < next.items.size(); i++) {
            Item it = next.items.get(i);
            if (i == cells.size()) cells.add(pool.take());
            Cell c = cells.get(i);
            c.at = i;
            c.show(it, stage.skin);
            int x = Math.round(stage.rtl ? next.w - it.x - it.w : it.x), y = Math.round(it.y);
            c.layout(x, y, x + Math.round(it.w), y + Math.round(it.h));
            c.setPivotX(it.w / 2);
            c.setPivotY(it.h / 2);
            tall = Math.max(tall, it.y + it.h);
            if (it.still) continue;
            if (first < 0) first = i;
            if (chosen < 0 && it.chosen) chosen = i;
            if (had != null && !it.id.isEmpty() && it.id.equals(had)) found = i;
        }
        int was = lit;
        if (found < 0 && had != null && !fresh && was >= 0 && !next.items.isEmpty()) found = near(Math.min(was, next.items.size() - 1));
        lit = found >= 0 ? found : chosen >= 0 ? chosen : first;
        for (Cell c : cells) c.light(has && c.at == lit, false);
        ringed();
        if (fresh) down.jump(0);
        if (down.to > room()) down.jump(room());
        if (has) seen(false);
    }

    /** The nearest place in the row of things that may be chosen. */
    private int near(int at) {
        for (int d = 0; d < of.items.size(); d++) {
            if (at - d >= 0 && !of.items.get(at - d).still) return at - d;
            if (at + d < of.items.size() && !of.items.get(at + d).still) return at + d;
        }
        return -1;
    }

    private float room() {
        return of.clip ? Math.max(0, tall - of.h) : 0;
    }

    private void seen(boolean soft) {
        if (!of.clip || lit < 0) return;
        Item it = of.items.get(lit);
        float lead = of.h * 0.28f, to = down.to;
        if (it.y - lead < to) to = it.y - lead;
        if (it.y + it.h + lead > to + of.h) to = it.y + it.h + lead - of.h;
        to = Math.max(0, Math.min(room(), to));
        if (soft) down.to(to, stage.pace);
        else down.jump(to);
    }

    @Override
    Item item(int at) {
        return of != null && at >= 0 && at < of.items.size() ? of.items.get(at) : null;
    }

    @Override
    Cell cell(int at) {
        return at >= 0 && at < cells.size() ? cells.get(at) : null;
    }

    private RectF at(int i) {
        Item it = of.items.get(i);
        float x = stage.rtl ? of.w - it.x - it.w : it.x;
        return new RectF(x, it.y, x + it.w, it.y + it.h);
    }

    @Override
    int move(int way) {
        if (lit < 0) return LEAVES;
        RectF from = at(lit);
        int best = -1;
        float least = Float.MAX_VALUE;
        for (int i = 0; i < of.items.size(); i++) {
            if (i == lit || of.items.get(i).still) continue;
            float far = Stage.far(from, at(i), Stage.side(way, stage.rtl));
            if (far < least) {
                least = far;
                best = i;
            }
        }
        if (best < 0) {
            // What stands above or below the last key, and cannot be chosen, is still to be read.
            if (of.clip && way == DOWN && down.to < room() - 1) {
                down.go(Math.min(room(), down.to + of.h * 0.6f));
                return MOVED;
            }
            if (of.clip && way == UP && down.to > 1) {
                down.go(Math.max(0, down.to - of.h * 0.6f));
                return MOVED;
            }
            return LEAVES;
        }
        set(best, true);
        return MOVED;
    }

    private void set(int to, boolean soft) {
        Cell was = cell(lit);
        if (was != null) was.light(false, soft);
        lit = to;
        Cell c = cell(lit);
        if (c != null) {
            c.light(has, soft);
        }
        ringed();
        seen(soft);
    }

    private void ringed() {
        Cell c = cell(lit);
        if (!has || c == null || c.item == null || !c.item.rings) {
            ring.setVisibility(INVISIBLE);
            return;
        }
        Item it = c.item;
        ring.around(it.w * it.zoom, it.h * it.zoom, it.r * it.zoom, stage.u, stage.skin);
        ring.setTranslationX(c.getLeft() - it.w * (it.zoom - 1) / 2);
        ring.setTranslationY(c.getTop() - it.h * (it.zoom - 1) / 2);
        ring.setVisibility(VISIBLE);
    }

    @Override
    boolean enter(RectF from, int way) {
        if (of == null) return false;
        int to = -1;
        if (from != null && of.near) {
            float least = Float.MAX_VALUE;
            RectF r = new RectF();
            for (int i = 0; i < cells.size(); i++) {
                if (of.items.get(i).still) continue;
                spot(cells.get(i), r);
                float far = Stage.far(from, r, Stage.side(way, stage.rtl));
                if (far == Float.MAX_VALUE) far = 1e8f + Math.abs(r.centerX() - from.centerX()) + Math.abs(r.centerY() - from.centerY());
                if (far < least) {
                    least = far;
                    to = i;
                }
            }
        } else {
            for (int i = 0; i < of.items.size() && to < 0; i++) if (of.items.get(i).chosen && !of.items.get(i).still) to = i;
            if (to < 0) to = lit >= 0 && lit < of.items.size() && !of.items.get(lit).still ? lit : near(0);
        }
        if (to < 0) return false;
        set(to, true);
        return true;
    }

    @Override
    boolean go(String id, boolean soft) {
        for (int i = 0; of != null && i < of.items.size(); i++)
            if (of.items.get(i).id.equals(id) && !of.items.get(i).still) {
                set(i, soft);
                return true;
            }
        return false;
    }

    @Override
    void places(List<RectF> to) {
        for (int i = 0; i < cells.size(); i++) {
            if (of.items.get(i).still) continue;
            RectF r = new RectF();
            spot(cells.get(i), r);
            to.add(r);
        }
    }

    @Override
    void light(boolean on, boolean soft) {
        has = on;
        Cell c = cell(lit);
        if (c != null) c.light(on, soft);
        ringed();
        if (on) seen(soft);
    }

    @Override
    void calm() {
        super.calm();
        if (down.to != down.at) down.go(down.to);
    }

    @Override
    float pace(int way) {
        return 0.13f;
    }

    @Override
    void rest() {
        down.stop();
        for (Cell c : cells) c.drop();
    }
}
