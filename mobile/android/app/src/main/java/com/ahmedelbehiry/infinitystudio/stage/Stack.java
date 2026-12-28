package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.RectF;

import java.util.ArrayList;
import java.util.List;

/** Rows one below the other, each with its name. The chosen row comes to the top of its part. */
final class Stack extends Block {
    private final Pad pad;
    private final List<Belt> belts = new ArrayList<>();
    private final Glide down = new Glide(16, this::slid);
    private int row;

    Stack(Context c, Stage stage) {
        super(c, stage);
        pad = new Pad(c);
        addView(pad);
    }

    private void slid() {
        pad.setTranslationY(-down.at);
    }

    @Override
    void take(Plan.Of next, boolean fresh) {
        String had = of == null || row >= of.rows.size() ? null : of.rows.get(row).id;
        super.take(next, fresh);
        while (belts.size() > next.rows.size()) {
            Belt b = belts.remove(belts.size() - 1);
            b.rest();
            pad.removeView(b);
        }
        float y = 0;
        int found = 0;
        for (int i = 0; i < next.rows.size(); i++) {
            Plan.Of r = next.rows.get(i);
            r.x = 0;
            r.w = next.w;
            r.y = y;
            y += r.h + next.gy;
            if (r.id.equals(had) && !fresh) found = i;
            boolean born = i >= belts.size();
            if (born) {
                Belt made = new Belt(getContext(), stage);
                made.inside = true;
                belts.add(made);
                pad.addView(belts.get(i));
            }
            Belt b = belts.get(i);
            boolean other = born || b.of == null || !b.of.id.equals(r.id);
            b.urgent(i == found);
            b.wake(Math.abs(i - found) <= 1);
            b.home = next.x;
            b.take(r, other || fresh);
        }
        row = found;
        lit = belts.isEmpty() ? -1 : 0;
        for (int i = 0; i < belts.size(); i++) if (belts.get(i).has != (has && i == row)) belts.get(i).light(has && i == row, false);
        reach(false);
    }

    private void reach(boolean soft) {
        if (belts.isEmpty()) return;
        for (int i = 0; i < belts.size(); i++) {
            Belt b = belts.get(i);
            b.urgent(i == row);
            b.wake(Math.abs(i - row) <= 1);
            // The rows that were passed go out, so that they do not stand on what is above the rows.
            float to = i < row ? 0 : 1;
            b.animate().cancel();
            if (soft && Math.abs(i - row) <= 1 && b.getAlpha() != to) b.animate().alpha(to).setDuration(to == 0 ? 110 : 160).start();
            else b.setAlpha(to);
        }
        float to = belts.get(row).of.y;
        if (soft) down.to(to, stage.pace);
        else down.jump(to);
    }

    @Override
    void calm() {
        if (belt() == null) return;
        for (Belt b : belts) if (b != belt()) b.calm();
        belt().calm();
        down.go(belt().of.y);
    }

    @Override
    float pace(int way) {
        return way == UP || way == DOWN ? 0.24f : belt() == null ? 0.12f : belt().pace(way);
    }

    private Belt belt() {
        return row < belts.size() ? belts.get(row) : null;
    }

    @Override
    Item item(int at) {
        return belt() == null ? null : belt().now();
    }

    @Override
    Cell cell(int at) {
        return belt() == null ? null : belt().cell(belt().lit);
    }

    int at() {
        return belt() == null ? -1 : belt().lit;
    }

    String of() {
        return belt() == null ? "" : belt().of.id;
    }

    @Override
    int move(int way) {
        Belt b = belt();
        if (b == null) return LEAVES;
        if (way == START || way == END) return b.move(way);
        int to = row + (way == DOWN ? 1 : -1);
        while (to >= 0 && to < belts.size() && belts.get(to).of.items.isEmpty()) to += way == DOWN ? 1 : -1;
        if (to < 0 || to >= belts.size()) return LEAVES;
        b.light(false, true);
        row = to;
        reach(true);
        belts.get(row).light(has, true);
        return MOVED;
    }

    @Override
    boolean enter(RectF from, int way) {
        if (belt() == null) return false;
        if (belt().of.items.isEmpty()) for (int i = 0; i < belts.size(); i++) if (!belts.get(i).of.items.isEmpty()) row = i;
        reach(true);
        return belt().enter(null, way);
    }

    @Override
    boolean go(String id, boolean soft) {
        for (int i = 0; i < belts.size(); i++) {
            if (!belts.get(i).go(id, soft)) continue;
            if (belt() != null) belt().light(false, soft);
            row = i;
            belts.get(i).light(has, soft);
            reach(soft);
            return true;
        }
        return false;
    }

    @Override
    void places(List<RectF> to) {
        if (belt() != null) belt().places(to);
    }

    @Override
    void light(boolean on, boolean soft) {
        has = on;
        if (belt() != null) belt().light(on, soft);
    }

    @Override
    void rest() {
        down.stop();
        for (Belt b : belts) b.rest();
    }
}
