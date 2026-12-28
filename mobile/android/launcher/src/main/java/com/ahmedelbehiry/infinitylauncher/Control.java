package com.ahmedelbehiry.infinitylauncher;

import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Display;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/** The settings: the parts at the side where reading begins, what each holds beside them, and a word on it. And the pad of the secret number. */
final class Control {
    private static final String[] PARTS = {"look", "home", "mind", "apps", "net", "sound", "picture", "devices", "rest", "lock", "time", "renews", "about"};
    private static final int[] SIGNS = {R.drawable.brush, R.drawable.house, R.drawable.mind, R.drawable.grid, R.drawable.net, R.drawable.sound, R.drawable.tv, R.drawable.phone, R.drawable.moon, R.drawable.lock, R.drawable.globe, R.drawable.down, R.drawable.info};
    private static final int WIDE = 850;
    private final Home home;
    private final Own own;
    private Home.Layer layer;
    private FrameLayout pane;
    private final Tile[] cats = new Tile[PARTS.length];
    private TextView head, words;
    private ImageView sign;
    private int part, stood = -1;
    private float y;
    private boolean free;
    private Runnable coming;

    Control(Home home) {
        this.home = home;
        own = home.own;
    }

    /** One look in small, as it will be. */
    static final class Mini extends View {
        private final Look look;
        private final String name;
        private final boolean yes;
        private final float u;
        private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);

        Mini(android.content.Context app, Look look, String name, boolean yes, float u, android.graphics.Typeface face) {
            super(app);
            this.look = look;
            this.name = name;
            this.yes = yes;
            this.u = u;
            pen.setTypeface(face);
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight();
            boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
            c.drawColor(look.night);
            float side = 26 * u, far = rtl ? 26 * u : w - 100 * u;
            bar(c, rtl, w, side, 28 * u, 150 * u, 15 * u, look.text);
            bar(c, rtl, w, side, 54 * u, 100 * u, 9 * u, look.soft);
            pen.setShader(new android.graphics.LinearGradient(0, 22 * u, 74 * u, 108 * u, 0xffffcf7a, 0xffb5502a, android.graphics.Shader.TileMode.CLAMP));
            c.drawRoundRect(far, 22 * u, far + 74 * u, 108 * u, 9 * u, 9 * u, pen);
            pen.setShader(null);
            for (int i = 0; i < 4; i++) bar(c, rtl, w, side + i * 94 * u, 124 * u, 80 * u, 36 * u, i == 0 ? look.gold : look.field);
            pen.setColor(look.text);
            pen.setTextSize(26 * u);
            pen.setTextAlign(rtl ? Paint.Align.RIGHT : Paint.Align.LEFT);
            c.drawText(name, rtl ? w - side : side, h - 20 * u, pen);
            if (!yes) return;
            float x = rtl ? 40 * u : w - 40 * u;
            pen.setColor(look.gold);
            c.drawCircle(x, h - 28 * u, 17 * u, pen);
            pen.setColor(look.on);
            pen.setStrokeWidth(4 * u);
            c.drawLine(x - 8 * u, h - 28 * u, x - 2 * u, h - 21 * u, pen);
            c.drawLine(x - 2 * u, h - 21 * u, x + 9 * u, h - 35 * u, pen);
        }

        private void bar(Canvas c, boolean rtl, float w, float start, float y, float wide, float tall, int colour) {
            pen.setColor(colour);
            float x = rtl ? w - start - wide : start;
            c.drawRoundRect(x, y, x + wide, y + tall, 7 * u, 7 * u, pen);
        }
    }

    Tile cat() {
        return cats[part];
    }

    /** The first of what the part holds. */
    Tile option() {
        for (Tile t : layer.tiles) if (!"cat".equals(t.getTag())) return t;
        return null;
    }

    /** After the page was drawn anew: where the person was. */
    void again() {
        int at = stood;
        free = true;
        open(part);
        if (at < 0) return;
        int n = -1;
        for (Tile t : layer.tiles) if (!"cat".equals(t.getTag()) && ++n == at) {
            t.requestFocus();
            return;
        }
    }

    void open(int which) {
        if (own.on("lock-set", false) && own.hasPin() && !free) {
            guard(() -> {
                free = true;
                open(which);
            });
            return;
        }
        free = false;
        part = which;
        layer = home.sheet("control", home.say("set"), 0);
        for (int i = 0; i < PARTS.length; i++) {
            int mine = i;
            Tile t = new Tile(home, home.say(PARTS[i]), true, home.u, 27, home.bold, () -> {
                Tile first = option();
                if (first != null) first.requestFocus();
            }).bare();
            t.setTag("cat");
            t.lay(home.u, 430, 58);
            t.line(home.sign(SIGNS[i]), "", home.plain, home.u);
            t.wide(home.u);
            t.dress(home.look, home.u);
            home.put(layer.inside, t, Home.EDGE, 184 + i * 65, 430, 58);
            layer.tiles.add(t);
            cats[i] = t;
        }
        sign = new ImageView(home);
        home.put(layer.inside, sign, 1500, 200, 84, 84);
        head = home.text(home.bold, 32, home.look.text);
        home.put(layer.inside, head, 1500, 310, 324, 88);
        words = home.text(home.plain, 25, home.look.soft);
        words.setLineSpacing(9 * home.u, 1);
        home.put(layer.inside, words, 1500, 392, 324, 260);
        home.show(layer, null, 0);
        for (int i = 0; i < PARTS.length; i++) {
            int mine = i;
            cats[i].setOnFocusChangeListener((v, on) -> {
                if (!on) return;
                stood = -1;
                if (mine == part && pane != null && pane.isAttachedToWindow()) return;
                part = mine;
                // Whoever runs past the parts does not wait for each.
                if (coming != null) home.main.removeCallbacks(coming);
                coming = this::fill;
                home.main.postDelayed(coming, 90);
            });
        }
        fill();
        cats[part].requestFocus();
    }

    private void add(Tile t, float h) {
        t.dress(home.look, home.u);
        home.put(pane, t, 590, y, WIDE, h);
        layer.tiles.add(t);
        y += h + 12;
    }

    private void row(String name, int sign, String now, Runnable go) {
        add(home.stay(name, sign, now, WIDE, go), 80);
    }

    private void onOff(String name, int sign, String key, boolean unless, Runnable then) {
        Tile[] one = new Tile[1];
        one[0] = home.stay(home.say(name), sign, "", WIDE, () -> {
            boolean now = !own.on(key, unless);
            home.choose(key, now);
            one[0].toggle(now, home.u, home.say(now ? "is-first" : "never"));
            if (then != null) then.run();
        });
        boolean now = own.on(key, unless);
        one[0].toggle(now, home.u, home.say(now ? "is-first" : "never"));
        add(one[0], 80);
    }

    private void redraw() {
        free = true;
        home.redraw(null);
    }

    private void looks(FrameLayout in, Home.Layer l, float start, float top, float w, Consumer<String> then) {
        String now = own.on("auto", false) || own.on("follow", false) ? "" : own.text("look", "night");
        String[] both = {"night", "light"};
        for (int i = 0; i < 2; i++) {
            String name = both[i];
            Tile t = new Tile(home, "", false, home.u, 27, home.bold, () -> then.accept(name));
            t.lay(home.u, w, 214);
            t.hold(new Mini(home, Look.of(name, own.text("tone", "gold")), home.say(name), name.equals(now), home.u, home.bold), Math.round(w * home.u), Math.round(214 * home.u));
            t.setContentDescription(home.say(name));
            t.dress(home.look, home.u);
            home.put(in, t, start + i * (w + 26), top, w, 214);
            l.tiles.add(t);
        }
    }

    /** One of the eight colours: a drop of it, and its name. */
    static final class Drop extends View {
        private final Look worn, of;
        private final String name;
        private final boolean yes;
        private final float u;
        private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);

        Drop(android.content.Context app, Look worn, Look of, String name, boolean yes, float u, android.graphics.Typeface face) {
            super(app);
            this.worn = worn;
            this.of = of;
            this.name = name;
            this.yes = yes;
            this.u = u;
            pen.setTypeface(face);
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), r = 19 * u;
            boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
            float x = rtl ? w - 40 * u : 40 * u;
            pen.setStyle(Paint.Style.FILL);
            pen.setShader(new android.graphics.LinearGradient(x - r, h / 2 - r, x + r, h / 2 + r, of.accent, of.two, android.graphics.Shader.TileMode.CLAMP));
            c.drawCircle(x, h / 2, r, pen);
            pen.setShader(null);
            if (yes) {
                pen.setStyle(Paint.Style.STROKE);
                pen.setStrokeWidth(3 * u);
                pen.setColor(worn.accent);
                c.drawCircle(x, h / 2, r + 6 * u, pen);
                pen.setStyle(Paint.Style.FILL);
            }
            pen.setColor(yes ? worn.accent : worn.text);
            pen.setTextSize(23 * u);
            pen.setTextAlign(rtl ? Paint.Align.RIGHT : Paint.Align.LEFT);
            c.drawText(name, rtl ? w - 74 * u : 74 * u, h / 2 + 8 * u, pen);
        }
    }

    private void tones(FrameLayout in, Home.Layer l, float start, float top) {
        String now = own.on("follow", false) ? "" : own.text("tone", "gold");
        boolean pale = home.look.pale();
        for (int i = 0; i < Look.TONES.length; i++) {
            String tone = Look.TONES[i], name = home.say("tone-" + tone);
            Tile t = new Tile(home, "", false, home.u, 24, home.bold, () -> {
                own.put("follow", false);
                home.choose("tone", tone);
                redraw();
            });
            t.lay(home.u, 199, 78);
            t.hold(new Drop(home, home.look, Look.of(pale ? "light" : "night", tone), name, tone.equals(now), home.u, home.bold), Math.round(199 * home.u), Math.round(78 * home.u));
            t.setContentDescription(name);
            t.dress(home.look, home.u);
            home.put(in, t, start + i % 4 * 217, top + i / 4 * 96, 199, 78);
            l.tiles.add(t);
        }
    }

    private void fill() {
        if (home.top() != layer) return;
        if (pane != null && pane.getParent() == layer.inside) layer.inside.removeView(pane);
        layer.tiles.removeIf(t -> !"cat".equals(t.getTag()));
        pane = new FrameLayout(home);
        pane.setClipChildren(false);
        layer.inside.addView(pane, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, Math.round(2400 * home.u)));
        y = 184;
        String now = PARTS[part];
        for (int i = 0; i < cats.length; i++) {
            cats[i].here(i == part);
            cats[i].dress(home.look, home.u);
        }
        sign.setImageDrawable(home.sign(SIGNS[part]));
        sign.setColorFilter(home.look.accent);
        head.setText(home.say(now));
        words.setText(home.say(now + "-said"));
        switch (now) {
            case "look" -> {
                looks(pane, layer, 590, y, 412, name -> {
                    own.put("auto", false);
                    own.put("follow", false);
                    home.choose("look", name);
                    redraw();
                });
                y += 240;
                tones(pane, layer, 590, y);
                y += 206;
                onOff("auto", R.drawable.clock, "auto", false, () -> {
                    if (own.on("auto", false)) home.choose("follow", false);
                    redraw();
                });
                onOff("follow", R.drawable.star, "follow", false, () -> {
                    if (own.on("follow", false)) home.choose("auto", false);
                    redraw();
                });
                onOff("sharp", R.drawable.eye, "sharp", false, this::redraw);
                onOff("motion", R.drawable.move, "motion", true, this::redraw);
            }
            case "home" -> {
                onOff("begun", R.drawable.play, "row-begun", true, this::redraw);
                onOff("games", R.drawable.ball, "row-games", true, this::redraw);
                onOff("inputs", R.drawable.plug, "row-inputs", true, this::redraw);
                row(home.say("first"), R.drawable.house, home.isFirst() ? home.say("is-first") : "", () -> {
                    if (home.isFirst()) home.page(Settings.ACTION_HOME_SETTINGS);
                    else home.first();
                });
            }
            case "mind" -> {
                row(home.say("mind-talk"), R.drawable.mind, "", () -> home.leave("mind"));
                row(home.say("key"), R.drawable.key, home.say(home.safe().has() ? "ready" : "not-ready"), this::keys);
                Tile[] who = new Tile[1];
                who[0] = home.stay(home.say("mind-who"), R.drawable.sound, home.say("who-" + at(Speech.VOICES, own.text("mind-who", ""))), WIDE, () -> {
                    int to = (at(Speech.VOICES, own.text("mind-who", "")) + 1) % Speech.VOICES.length;
                    home.choose("mind-who", Speech.VOICES[to]);
                    who[0].state(home.say("who-" + to));
                });
                add(who[0], 80);
                onOff("mind-voice", R.drawable.sound, "mind-voice", true, null);
                row(home.say("city"), R.drawable.globe, own.text("city", ""), () -> home.write(home.say("city"), own.text("city", ""), false, s -> {
                    home.choose("city", s.length() > 60 ? s.substring(0, 60) : s);
                    refill();
                }));
                boolean over = Settings.canDrawOverlays(home);
                row(home.say("bell-over"), R.drawable.bell, home.say(over ? "allowed" : "not-allowed"), () -> home.about(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, home.getPackageName()));
                int kept = home.diary.list("facts").length() + home.diary.list("notes").length() + home.diary.list("reminders").length();
                if (kept > 0) row(home.say("forget"), R.drawable.trash, String.valueOf(kept), this::forget);
                onOff("mind-bar", R.drawable.eye, "mind-bar", true, this::redraw);
            }
            case "apps" -> {
                row(home.say("all"), R.drawable.grid, String.valueOf(home.all.size()), () -> home.leave("apps"));
                int away = home.every.size() - home.all.size();
                if (away > 0) row(home.say("away"), R.drawable.eye, String.valueOf(away), home::away);
                boolean has = home.getPackageManager().getLaunchIntentForPackage(Home.LOADER) != null || home.getPackageManager().getLeanbackLaunchIntentForPackage(Home.LOADER) != null;
                row("Downloader", R.drawable.down, home.say(has ? "installed" : "loader-get"), () -> home.open(Home.LOADER));
                Intent shop = home.getPackageManager().getLeanbackLaunchIntentForPackage("com.android.vending");
                if (shop != null) row(home.say("store"), R.drawable.star, "", () -> home.open("com.android.vending"));
                android.os.StatFs disk = new android.os.StatFs(android.os.Environment.getDataDirectory().getPath());
                row(home.say("disk"), R.drawable.disk, home.say("space", String.format(Locale.ROOT, "%.1f", disk.getAvailableBytes() / 1e9)), () -> home.page(Settings.ACTION_INTERNAL_STORAGE_SETTINGS));
            }
            case "net" -> {
                row(home.say("net-now"), R.drawable.net, home.say(home.way()), () -> home.page(Settings.ACTION_WIFI_SETTINGS));
                row(home.say("net-at"), R.drawable.info, address(), () -> {
                });
                row(home.say("net-set"), R.drawable.sliders, "", () -> home.page(Settings.ACTION_WIFI_SETTINGS));
            }
            case "sound" -> {
                Tile v = home.volume(WIDE);
                if (v != null) add(v, 80);
                onOff("ticks", R.drawable.move, "ticks", true, null);
                onOff("greet", R.drawable.power, "greet", true, null);
                row(home.say("voice"), R.drawable.sliders, "", () -> home.page(Settings.ACTION_SOUND_SETTINGS));
            }
            case "picture" -> {
                Display.Mode m = home.getWindowManager().getDefaultDisplay().getMode();
                row(home.say("mode"), R.drawable.tv, String.format(Locale.ROOT, "%d×%d, %.0f Hz", m.getPhysicalWidth(), m.getPhysicalHeight(), m.getRefreshRate()), () -> home.page(Settings.ACTION_DISPLAY_SETTINGS));
                row(home.say("picture"), R.drawable.img, "", () -> home.page(Settings.ACTION_DISPLAY_SETTINGS));
                List<android.media.tv.TvInputInfo> plugs = home.inputs();
                if (!plugs.isEmpty()) row(home.say("inputs"), R.drawable.plug, String.valueOf(plugs.size()), home::sources);
            }
            case "devices" -> {
                row(home.say("pair"), R.drawable.phone, "", () -> home.studio("{\"pair\":true}"));
                row(home.say("blue"), R.drawable.blue, "", () -> home.blue.open());
            }
            case "rest" -> {
                add(home.bed(WIDE), 80);
                row(home.say("dream"), R.drawable.img, "", () -> home.page(Settings.ACTION_DREAM_SETTINGS));
                row(home.say("power"), R.drawable.power, "", home::off);
            }
            case "lock" -> {
                boolean pin = own.hasPin();
                row(home.say("pin-set"), R.drawable.lock, pin ? home.say("is-first") : "", () -> {
                    if (pin) guard(this::fresh);
                    else fresh();
                });
                if (pin) {
                    int[] n = {0};
                    for (Home.App a : home.every) if (own.locked(a.id)) n[0]++;
                    row(home.say("locked"), R.drawable.grid, String.valueOf(n[0]), () -> guard(this::locks));
                    onOff("lock-set", R.drawable.sliders, "lock-set", false, null);
                    row(home.say("pin-off"), R.drawable.trash, "", () -> guard(() -> {
                        own.pin(null);
                        home.choose("pinned", false);
                        stood = -1;
                        fill();
                        cat().requestFocus();
                    }));
                }
            }
            case "time" -> {
                String[] tongues = {"", "ar", "en", "fr", "it", "es"}, names = {home.say("as-studio"), "العربية", "English", "Français", "Italiano", "Español"};
                row(home.say("tongue"), R.drawable.globe, names[at(tongues, own.text("tongue", ""))], () -> {
                    home.choose("tongue", tongues[(at(tongues, own.text("tongue", "")) + 1) % tongues.length]);
                    redraw();
                });
                String[] hours = {"", "12", "24"}, said = {"as-tv", "c12", "c24"};
                Tile[] one = new Tile[1];
                one[0] = home.stay(home.say("clock"), R.drawable.clock, home.say(said[at(hours, own.text("clock", ""))]), WIDE, () -> {
                    int to = (at(hours, own.text("clock", "")) + 1) % 3;
                    home.choose("clock", hours[to]);
                    one[0].state(home.say(said[to]));
                    home.tell();
                });
                add(one[0], 80);
                row(home.say("date-set"), R.drawable.sliders, "", () -> home.page(Settings.ACTION_DATE_SETTINGS));
            }
            case "renews" -> {
                row(home.say("version"), R.drawable.star, home.fresh.now(), () -> {
                });
                row(home.say("renew-seek"), R.drawable.down, home.fresh.there(), () -> home.fresh.open());
            }
            default -> {
                row(home.say("model"), R.drawable.tv, Build.MODEL, () -> {
                });
                row("Android", R.drawable.info, Build.VERSION.RELEASE, () -> {
                });
                row(home.say("tv"), R.drawable.sliders, "", () -> home.page(Settings.ACTION_SETTINGS));
            }
        }
        int n = 0;
        for (Tile t : layer.tiles) {
            if ("cat".equals(t.getTag())) continue;
            int mine = n++;
            home.watch(layer, t);
            View.OnFocusChangeListener first = t.getOnFocusChangeListener();
            t.setOnFocusChangeListener((v, on) -> {
                first.onFocusChange(v, on);
                if (on) stood = mine;
            });
        }
        pane.setAlpha(0);
        pane.animate().alpha(1).setDuration(160).start();
    }

    /** The same part again, after something in it was changed on another page. */
    private void refill() {
        int at = stood;
        if (home.top() != layer) return;
        fill();
        int n = -1;
        for (Tile t : layer.tiles) if (!"cat".equals(t.getTag()) && ++n == at) {
            t.requestFocus();
            return;
        }
        cat().requestFocus();
    }

    /** The key that the assistant thinks with: typed here, or the one that Infinity Studio already has, when the person wants that. */
    void keys() {
        List<Tile> t = new java.util.ArrayList<>();
        Consumer<String> keep = k -> {
            if (k.isEmpty()) return;
            home.note(home.say(home.safe().save(k) ? "key-saved" : "key-bad"));
            if (layer != null) refill();
        };
        t.add(home.stay(home.say("key-type"), R.drawable.brush, "", () -> {
            home.close();
            home.write(home.say("key-paste"), "", true, keep);
        }));
        if (home.has(Home.STUDIO)) t.add(home.stay(home.say("key-studio"), R.drawable.star, "", () -> {
            home.close();
            home.studioKey(k -> {
                if (k.isEmpty()) home.note(home.say("key-none"));
                else keep.accept(k);
            });
        }));
        if (home.safe().has()) t.add(home.stay(home.say("key-off"), R.drawable.trash, "", () -> {
            home.close();
            home.safe().save("");
            home.note(home.say("said-done"));
            if (layer != null) refill();
        }));
        home.side("keys", home.say("key"), t);
        TextView how = home.text(home.plain, 25, home.look.soft);
        how.setLineSpacing(8 * home.u, 1);
        how.setText(home.say("key-how"));
        home.put(home.top().inside, how, 1920 - 700 + 56, 196 + t.size() * 94 + 24, 588, 260);
        home.top().board.getLayoutParams().height = Math.round((196 + t.size() * 94 + 270) * home.u);
    }

    private void forget() {
        List<Tile> t = new java.util.ArrayList<>();
        t.add(home.stay(home.say("later"), R.drawable.clock, "", home::close));
        t.add(home.stay(home.say("forget-yes"), R.drawable.trash, "", () -> {
            home.close();
            for (String s : new String[]{"facts", "notes", "reminders"}) home.diary.clear(s, "");
            home.pass();
            home.note(home.say("said-done"));
            stood = Math.max(0, stood - 1);
            refill();
        }));
        home.side("forget", home.say("forget"), t);
    }

    private static int at(String[] in, String what) {
        for (int i = 0; i < in.length; i++) if (in[i].equals(what)) return i;
        return 0;
    }

    private String address() {
        ConnectivityManager c = home.getSystemService(ConnectivityManager.class);
        LinkProperties p = c == null ? null : c.getLinkProperties(c.getActiveNetwork());
        if (p != null) for (LinkAddress a : p.getLinkAddresses()) if (a.getAddress() instanceof java.net.Inet4Address) return a.getAddress().getHostAddress();
        return home.say("offline");
    }

    /** The first evening: which look, and then what comes after. */
    void hello(Runnable then) {
        Home.Layer l = home.sheet("hello", home.say("hello"), 0);
        looks(l.inside, l, 500, 380, 447, name -> {
            home.choose("look", name);
            home.redraw(then);
        });
        home.show(l, l.tiles.get(0), 0);
    }

    /* ---- the secret number ---- */

    private String typed = "";
    private TextView dots;
    private Consumer<String> whole;
    private int wrong;
    private long until;

    /** Does it only for somebody who knows the number. */
    void guard(Runnable then) {
        if (!own.hasPin()) {
            then.run();
            return;
        }
        if (SystemClock.elapsedRealtime() < until) {
            home.note(home.say("pin-wait"));
            return;
        }
        pad(home.say("pin-ask"), n -> {
            home.close();
            if (own.right(n)) {
                wrong = 0;
                then.run();
                return;
            }
            if (++wrong >= 5) {
                wrong = 0;
                until = SystemClock.elapsedRealtime() + 30000;
                home.note(home.say("pin-wait"));
            } else {
                home.note(home.say("pin-bad"));
                guard(then);
            }
        });
    }

    private void fresh() {
        pad(home.say("pin-new"), one -> {
            home.close();
            pad(home.say("pin-again"), two -> {
                home.close();
                if (!one.equals(two)) {
                    home.note(home.say("pin-bad"));
                    return;
                }
                own.pin(one);
                home.choose("pinned", true);
                home.note(home.say("pin-done"));
                stood = -1;
                fill();
                cat().requestFocus();
            });
        });
    }

    private void locks() {
        List<Tile> t = new java.util.ArrayList<>();
        for (Home.App a : home.every) {
            if (a.missing) continue;
            Tile[] one = new Tile[1];
            one[0] = home.stay(a.name, R.drawable.lock, "", () -> {
                boolean now = !own.locked(a.id);
                own.lock(a.id, now);
                home.pass();
                one[0].toggle(now, home.u, home.say(now ? "is-first" : "never"));
            });
            one[0].toggle(own.locked(a.id), home.u, home.say(own.locked(a.id) ? "is-first" : "never"));
            t.add(one[0]);
        }
        home.side("locks", home.say("locked"), t);
    }

    private void pad(String name, Consumer<String> then) {
        typed = "";
        whole = then;
        Home.Layer l = home.sheet("pad", name, 700);
        dots = home.text(home.bold, 60, home.look.accent);
        dots.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        home.put(l.inside, dots, 1268, 220, 604, 80);
        dots();
        for (int i = 0; i < 12; i++) {
            if (i == 9) continue;
            int n = i == 10 ? 0 : i + 1;
            String face = i == 11 ? home.say("clear") : String.valueOf(n);
            Tile t = new Tile(home, face, true, home.u, i == 11 ? 26 : 38, home.bold, i == 11 ? () -> {
                typed = typed.isEmpty() ? "" : typed.substring(0, typed.length() - 1);
                dots();
            } : () -> digit(n));
            t.lay(home.u, 180, 96);
            t.dress(home.look, home.u);
            // The numbers stand as on a telephone in every language.
            home.put(l.inside, t, 1268 + ("ar".equals(home.tongue()) ? 2 - i % 3 : i % 3) * 212, 340 + i / 3 * 118, 180, 96);
            l.tiles.add(t);
        }
        home.show(l, l.tiles.get(0), 0);
    }

    private void dots() {
        dots.setText("●●●●".substring(0, typed.length()) + "○○○○".substring(typed.length()));
    }

    void digit(int n) {
        if (typed.length() >= 4) return;
        typed += n;
        dots();
        if (typed.length() < 4) return;
        String all = typed;
        home.main.postDelayed(() -> whole.accept(all), 160);
    }
}
