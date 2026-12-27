package com.ahmedelbehiry.infinitylauncher;

import android.os.SystemClock;
import android.text.TextUtils;
import android.widget.TextView;

import com.ahmedelbehiry.renew.Shop;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Tells of a newer version of this screen. For three days the person chooses when. After that it is put in place at once. */
final class Fresh {
    private static final long DAY = 20 * 3600000L;
    private final Home home;
    private final Shop shop;
    private Home.Layer layer;
    private TextView words;
    private Tile now;
    private boolean must, began;
    private int failed;
    private long free;

    Fresh(Home home) {
        this.home = home;
        shop = Shop.of(home);
        shop.ear(() -> home.main.post(this::told));
        shop.rounds();
    }

    void end() {
        shop.ear(null);
    }

    void seen(boolean on) {
        shop.shown(on);
        if (!on) return;
        shop.check(false, null);
        home.main.postDelayed(this::look, 2500);
    }

    /** Never while the person is on the way to something. */
    void look() {
        if (layer != null || home.isDestroyed() || !Home.seen || home.top() != null || home.idle() < 5000) return;
        JSONObject v = shop.view();
        if (v.optString("version").isEmpty()) return;
        if (v.optBoolean("must")) {
            if (SystemClock.elapsedRealtime() > free) page(v);
        } else if (System.currentTimeMillis() - home.own.late() > DAY) page(v);
    }

    /** From the settings: it looks first, and says what it found. */
    void open() {
        home.note(home.say("renew-looks"));
        shop.check(true, heard -> home.main.post(() -> {
            if (home.isDestroyed()) return;
            JSONObject v = shop.view();
            if (!v.optString("version").isEmpty()) page(v);
            else home.note(home.say(heard ? "renew-none" : "renew-line"));
        }));
    }

    String now() {
        return shop.view().optString("now");
    }

    /** What waits to be put in place, for the settings. */
    String there() {
        String v = shop.view().optString("version");
        return v.isEmpty() ? "" : home.say("renew-there", v);
    }

    private void page(JSONObject v) {
        if (layer != null) return;
        must = v.optBoolean("must");
        began = false;
        failed = 0;
        Home.Layer l = home.sheet(must ? "must" : "renew", home.say("renew"), 700);
        words = home.text(home.plain, 26, home.look.soft);
        words.setLineSpacing(8 * home.u, 1);
        words.setMaxLines(8);
        words.setEllipsize(TextUtils.TruncateAt.END);
        home.put(l.inside, words, 1920 - 700 + 56, 190, 588, 330);
        List<Tile> t = new ArrayList<>();
        t.add(now = home.stay(home.say("renew-now"), R.drawable.down, "", this::take));
        t.add(home.stay(home.say("later"), R.drawable.clock, "", this::later));
        float y = 540;
        for (Tile one : t) {
            one.dress(home.look, home.u);
            home.put(l.inside, one, 1920 - 700 + 48, y, 604, 80);
            l.tiles.add(one);
            y += 94;
        }
        l.board.getLayoutParams().height = Math.round((y - 2) * home.u);
        layer = l;
        l.gone = () -> layer = null;
        home.show(l, now, y);
        told();
        if (must) take();
    }

    private void take() {
        began = true;
        shop.take();
    }

    private void later() {
        String state = shop.view().optString("state");
        if (must) {
            // Nobody is shut out of the television because the line is down or Android refuses.
            if (failed == 0 || state.equals("run")) return;
            free = SystemClock.elapsedRealtime() + 6 * 3600000L;
        } else home.own.late(System.currentTimeMillis());
        home.close();
    }

    /** Whether the back key may shut the page. */
    boolean held() {
        return layer != null && must && failed == 0;
    }

    private void told() {
        if (layer == null) return;
        JSONObject v = shop.view();
        String state = v.optString("state");
        if (began && state.matches("line|refused|no")) {
            began = false;
            failed++;
        }
        boolean runs = state.equals("run") || state.equals("ask");
        now.state(state.equals("run") ? v.optInt("part") + "%" : state.equals("ask") ? home.say("renew-puts") : "");
        String line;
        if (state.equals("line")) line = home.say("renew-line");
        else if (state.equals("refused")) line = home.say("renew-refused");
        else if (state.equals("no")) line = home.say("renew-no");
        else if (!v.optBoolean("leave", true)) line = home.say("renew-leave");
        else if (must) line = home.say("renew-must");
        else {
            long days = Math.max(1, (v.optLong("left") + 86399999L) / 86400000L);
            line = home.say("renew-days", days);
        }
        if (runs) line = home.say("renew-shuts");
        JSONObject all = v.optJSONObject("news");
        String news = all == null ? "" : all.optString(home.tongue(), all.optString("ar"));
        words.setText(String.format(Locale.ROOT, "%s\n%s%s", home.say("renew-to", v.optString("version")), line, news.isEmpty() ? "" : "\n\n" + news));
    }
}
