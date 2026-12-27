package com.ahmedelbehiry.infinitylauncher;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.ContentObserver;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.PaintDrawable;
import android.graphics.drawable.ShapeDrawable;
import android.graphics.drawable.shapes.RectShape;
import android.graphics.fonts.Font;
import android.graphics.fonts.FontFamily;
import android.graphics.fonts.FontStyle;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.format.DateFormat;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The first screen of the television: the room of the look that Infinity Studio wears, what was begun, the clock, and the apps. */
public final class Home extends Activity {
    private static final String STUDIO = "com.ahmedelbehiry.infinitystudio", PERMIT = STUDIO + ".permission.HOME", KEY = STUDIO + ".KEY";
    private static final Uri SHELF = Uri.parse("content://" + STUDIO + ".shelf/now");
    /** While the person has made no order of their own, these stand first. */
    private static final List<String> KNOWN = List.of("com.google.android.youtube.tv", "com.amazon.firetv.youtube", "com.netflix.ninja", "net.mbc.shahidTV", "net.mbc.shahid", "com.amazon.amazonvideo.livingroom", "com.disney.disneyplus", "com.apple.atve.androidtv.appletv", "com.spotify.tv.android");
    private static final int STEP = 292, WIDE = 264, TALL = 148, EDGE = 96, WIDTH = 900;

    private static final class App {
        String id, name;
        Drawable sign;
        boolean banner;
    }

    /** One row of the page: its name, its tiles, and how far down it stands. */
    private static final class Row {
        FrameLayout box;
        List<Tile> tiles = new ArrayList<>();
        float y, step;
        int see;
        Tile last;
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newFixedThreadPool(3);
    private final Map<String, Bitmap> pictures = new HashMap<>();
    private final Map<String, App> signs = new HashMap<>();
    private FrameLayout frame, stage, row, sheet;
    private View dusk;
    private final List<Row> rows = new ArrayList<>();
    private Row on;
    private Tile back;
    private int moving = -1;
    private long pressed;
    private JSONArray order = new JSONArray(), hidden = new JSONArray(), channels = new JSONArray();
    private int sleep;
    private boolean hand, front, ask;
    private ImageView room;
    private View veil;
    private Life life;
    private Screen screen;
    private TextView clock, day, match, note;
    private Tile play;
    private final List<Tile> tools = new ArrayList<>(), apps = new ArrayList<>();
    private List<Tile> list = new ArrayList<>();
    private int columns = 1, film, turn;
    private float u = 1;
    private Look look = Look.of("");
    private String tongue = "ar", dressed = "";
    private JSONArray films = new JSONArray();
    private Typeface light, plain, bold;
    /** Every app, and those that the person wants to see. */
    private List<App> every = new ArrayList<>(), all = new ArrayList<>();
    private boolean first = true;
    private Runnable gone;

    private final BroadcastReceiver ticks = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            tell();
        }
    }, keys = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            String k = String.valueOf(it.getStringExtra("key"));
            if ("studio".equals(k)) studio(null);
            else if ("open".equals(k)) open(it.getStringExtra("app"));
            else if ("inputs".equals(k) || "panel".equals(k)) lead(k);
            else press(k);
        }
    }, packs = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            signs.clear();
            read();
        }
    };
    private final ContentObserver shelf = new ContentObserver(main) {
        @Override
        public void onChange(boolean self) {
            read();
        }
    };

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> press("back"));
        plain = letters(400);
        light = letters(300);
        bold = letters(600);
        frame = new FrameLayout(this);
        frame.setClipChildren(false);
        frame.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            if (r - l != or - ol) main.post(() -> {
                dressed = "";
                draw();
            });
        });
        setContentView(frame);
        try {
            JSONObject had = new JSONObject(getPreferences(MODE_PRIVATE).getString("shelf", "{}"));
            take(had);
        } catch (JSONException none) {
            // The first time there is nothing.
        }
        asked(getIntent());
    }

    /** The phone asked for the plugs or for the controls. */
    private void asked(Intent it) {
        String go = it == null ? null : it.getStringExtra("go");
        if (go == null) return;
        it.removeExtra("go");
        main.postDelayed(() -> lead(go), 400);
    }

    private String led = "";

    private void lead(String k) {
        // It may be told twice, by the word and by the page that opens.
        if (play == null || isDestroyed() || sheet != null && k.equals(led)) return;
        if ("inputs".equals(k)) sources();
        else if ("panel".equals(k)) settings();
        led = k;
    }

    /** The letters of the app, with the ones of the television behind them. */
    private Typeface letters(int weight) {
        if (Build.VERSION.SDK_INT >= 29) try {
            Typeface.CustomFallbackBuilder made = null;
            for (String f : new String[]{"alexandria-ar.ttf", "alexandria.ttf"}) {
                FontFamily one = new FontFamily.Builder(new Font.Builder(getAssets(), f).setFontVariationSettings("'wght' " + weight).setWeight(weight).build()).build();
                if (made == null) made = new Typeface.CustomFallbackBuilder(one);
                else made.addCustomFallback(one);
            }
            return made.setSystemFallback("sans-serif").setStyle(new FontStyle(weight, FontStyle.FONT_SLANT_UPRIGHT)).build();
        } catch (IOException | RuntimeException none) {
            // The build on this computer has none of them.
        }
        return Typeface.create(weight < 400 ? "sans-serif-light" : weight > 500 ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL);
    }

    @Override
    protected void onStart() {
        super.onStart();
        ContextCompat.registerReceiver(this, ticks, new IntentFilter(Intent.ACTION_TIME_TICK), ContextCompat.RECEIVER_NOT_EXPORTED);
        // Only Infinity Studio, with the same signature, presses keys here.
        ContextCompat.registerReceiver(this, keys, new IntentFilter(KEY), PERMIT, null, ContextCompat.RECEIVER_EXPORTED);
        IntentFilter packs = new IntentFilter(Intent.ACTION_PACKAGE_ADDED);
        packs.addAction(Intent.ACTION_PACKAGE_REMOVED);
        packs.addDataScheme("package");
        ContextCompat.registerReceiver(this, this.packs, packs, ContextCompat.RECEIVER_NOT_EXPORTED);
        try {
            getContentResolver().registerContentObserver(SHELF, true, shelf);
        } catch (RuntimeException none) {
            // Infinity Studio is not there yet.
        }
        if (life != null) life.run(true);
        tell();
        read();
    }

    @Override
    protected void onStop() {
        unregisterReceiver(ticks);
        unregisterReceiver(keys);
        unregisterReceiver(packs);
        getContentResolver().unregisterContentObserver(shelf);
        if (life != null) life.run(false);
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        work.shutdownNow();
        super.onDestroy();
    }

    /** The home key brings the person back to where this screen begins. */
    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        settle(true);
        close();
        climb(null);
        if (play != null) play.requestFocus();
        asked(it);
    }

    private String say(String key, Object... with) {
        return Words.of(key, tongue, with);
    }

    /* ---- what there is to show ---- */

    private void read() {
        int mine = ++turn;
        work.execute(() -> {
            JSONObject x = null;
            try (Cursor c = getContentResolver().query(SHELF, null, null, null, null)) {
                if (c != null && c.moveToFirst()) x = new JSONObject(c.getString(0));
            } catch (JSONException | RuntimeException none) {
                // Infinity Studio is not there, or is older than this screen.
            }
            JSONArray first = x == null ? own("order") : x.optJSONArray("order"), away = x == null ? own("hidden") : x.optJSONArray("hidden");
            List<App> found = look(first);
            JSONObject got = x;
            main.post(() -> {
                if (mine != turn || isDestroyed()) return;
                if (moving >= 0) return;
                hidden = away == null ? new JSONArray() : away;
                order = first == null ? new JSONArray() : first;
                every = found;
                String out = hidden.toString();
                all = new ArrayList<>();
                for (App a : found) if (!out.contains('"' + a.id + '"')) all.add(a);
                if (got != null) {
                    getPreferences(MODE_PRIVATE).edit().putString("shelf", got.toString()).apply();
                    take(got);
                }
                if (row == null || !drawn.equals(seen())) dressed = "";
                draw();
            });
        });
    }

    /** Everything that the rows are made of. While it is the same, nothing is drawn anew. */
    private String seen() {
        StringBuilder s = new StringBuilder(names(all).toString()).append(every.size()).append(channels);
        for (int i = 0; i < films.length(); i++) {
            JSONObject f = films.optJSONObject(i);
            if (f != null) s.append(f.optString("i")).append(f.optString("t")).append(f.optLong("at") / 60);
        }
        return s.toString();
    }

    private String drawn = "";

    /** What is kept here while Infinity Studio is not on the television. */
    private JSONArray own(String what) {
        try {
            return new JSONArray(getPreferences(MODE_PRIVATE).getString(what, "[]"));
        } catch (JSONException none) {
            return new JSONArray();
        }
    }

    /** Told to Infinity Studio, which keeps it for its safe copy too. Said back on the main line: whether it was done. */
    private void tell(ContentValues v, java.util.function.Consumer<Boolean> then) {
        work.execute(() -> {
            int n = 0;
            try {
                n = getContentResolver().update(SHELF, v, null, null);
            } catch (RuntimeException none) {
                // Infinity Studio is not there.
            }
            boolean done = n > 0;
            main.post(() -> {
                if (!isDestroyed()) then.accept(done);
            });
        });
    }

    private void keep(String what, JSONArray list) {
        String text = list.toString().replace("\\/", "/");
        getPreferences(MODE_PRIVATE).edit().putString(what, text).apply();
        ContentValues v = new ContentValues();
        v.put(what, text);
        tell(v, done -> {
            if (!done) read();
        });
    }

    private static List<String> names(List<App> of) {
        List<String> n = new ArrayList<>();
        for (App a : of) n.add(a.id);
        return n;
    }

    private void take(JSONObject x) {
        JSONObject s = x.optJSONObject("shelf");
        if (s == null) return;
        look = Look.of(s.optString("look"));
        tongue = s.optString("tongue", "ar");
        films = s.optJSONArray("rows") == null ? new JSONArray() : s.optJSONArray("rows");
        film = Math.min(film, Math.max(0, films.length() - 1));
        next = s.optString("next");
        channels = s.optJSONArray("live") == null ? new JSONArray() : s.optJSONArray("live");
        sleep = x.optInt("sleep");
        hand = x.optBoolean("hand");
        front = x.optBoolean("front");
    }

    private String next = "";

    private List<App> look(JSONArray order) {
        PackageManager has = getPackageManager();
        Map<String, ActivityInfo> ways = new LinkedHashMap<>();
        for (String kind : new String[]{Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER}) for (ResolveInfo one : has.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(kind), 0)) {
            ApplicationInfo it = one.activityInfo.applicationInfo;
            if (Intent.CATEGORY_LAUNCHER.equals(kind) && (it.flags & ApplicationInfo.FLAG_SYSTEM) != 0 || it.packageName.equals(STUDIO) || it.packageName.equals(getPackageName())) continue;
            ways.putIfAbsent(it.packageName, one.activityInfo);
        }
        Map<String, Integer> place = new HashMap<>();
        for (int i = 0; i < KNOWN.size(); i++) place.put(KNOWN.get(i), 1000 + i);
        for (int i = 0; order != null && i < order.length(); i++) place.put(order.optString(i), i);
        List<App> out = new ArrayList<>();
        for (Map.Entry<String, ActivityInfo> w : ways.entrySet()) {
            App a;
            synchronized (signs) {
                a = signs.get(w.getKey());
            }
            if (a == null) {
                a = new App();
                a.id = w.getKey();
                a.name = String.valueOf(w.getValue().loadLabel(has));
                a.sign = w.getValue().loadBanner(has);
                a.banner = a.sign != null;
                if (a.sign == null) a.sign = w.getValue().loadIcon(has);
                synchronized (signs) {
                    signs.put(a.id, a);
                }
            }
            out.add(a);
        }
        out.sort((a, b) -> {
            int d = Integer.compare(place.getOrDefault(a.id, 9999), place.getOrDefault(b.id, 9999));
            return d != 0 ? d : a.name.compareToIgnoreCase(b.name);
        });
        return out;
    }

    /* ---- the room ---- */

    private void put(View v, float x, float y, float w, float h) {
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(w < 0 ? (int) w : Math.round(w * u), h < 0 ? (int) h : Math.round(h * u), Gravity.TOP | Gravity.LEFT);
        at.leftMargin = Math.round(x * u);
        at.topMargin = Math.round(y * u);
        (stage == null ? frame : stage).addView(v, at);
    }

    private TextView text(Typeface face, float size, int colour) {
        TextView t = new TextView(this);
        t.setTypeface(face);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, size * u);
        t.setTextColor(colour);
        t.setIncludeFontPadding(false);
        t.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_START);
        return t;
    }

    private Drawable fade(float x0, float y0, float x1, float y1, int from, int to, float begin, float end) {
        PaintDrawable d = new PaintDrawable();
        d.setShape(new RectShape());
        d.setShaderFactory(new ShapeDrawable.ShaderFactory() {
            @Override
            public Shader resize(int w, int h) {
                return new LinearGradient(x0 * w, y0 * h, x1 * w, y1 * h, new int[]{from, from, to, to}, new float[]{0, begin, end, 1}, Shader.TileMode.CLAMP);
            }
        });
        return d;
    }

    /** Built once for a look, a language and a size. After that only what changed is told anew. */
    private void draw() {
        if (frame.getWidth() == 0) return;
        u = frame.getWidth() / 1920f;
        boolean rtl = "ar".equals(tongue);
        String now = look.name + tongue + frame.getWidth();
        if (!now.equals(dressed)) {
            dressed = now;
            drawn = seen();
            View lit = getCurrentFocus();
            int was = lit instanceof Tile ? apps.indexOf(lit) : -1;
            boolean sheet = this.sheet != null;
            Tile stood = lit instanceof Tile && on != null && on != rows.get(0) ? (Tile) lit : null;
            int stoodRow = stood == null ? -1 : rows.indexOf(on), stoodAt = stood == null ? -1 : on.tiles.indexOf(stood);
            settle(false);
            close();
            stage = null;
            frame.removeAllViews();
            frame.setBackgroundColor(look.night);
            frame.setLayoutDirection(rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
            room = new ImageView(this);
            room.setScaleType(ImageView.ScaleType.CENTER_CROP);
            room.setImageBitmap(asset(look.room + ".webp"));
            put(room, 0, 0, 1920, 1080);
            life = new Life(this);
            life.dress(look);
            put(life, 0, 0, 1920, 1080);
            life.run(true);
            veil = new View(this);
            int none = look.night & 0xffffff, most = none | 0xe0000000, much = none | 0xdb000000;
            veil.setBackground(new android.graphics.drawable.LayerDrawable(new Drawable[]{fade(0, 0, 0, 1, none, most, 0.55f, 0.82f), fade(1, 0, 0, 0, much, none, 0.26f, 0.42f)}));
            put(veil, 0, 0, 1920, 1080);
            // Further down the room goes dark, and only the rows are read.
            dusk = new View(this);
            dusk.setBackgroundColor(look.night);
            dusk.setAlpha(0);
            put(dusk, 0, 0, 1920, 1080);
            stage = new FrameLayout(this);
            stage.setClipChildren(false);
            frame.addView(stage, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            ImageView logo = new ImageView(this);
            logo.setImageResource(look.pale() ? R.drawable.logo_day : R.drawable.logo);
            put(logo, 1560, 58, 264, 62);
            screen = new Screen(this);
            screen.dress(look, u, bold, plain);
            screen.setElevation(20 * u);
            put(screen, look.screen[0], look.screen[1], look.screen[2], look.screen[3]);
            clock = text(light, 150, look.text);
            clock.setTextDirection(View.TEXT_DIRECTION_LTR);
            clock.setTextAlignment(View.TEXT_ALIGNMENT_GRAVITY);
            clock.setGravity(Gravity.RIGHT);
            put(clock, 1224, 240, 600, 170);
            day = text(plain, 32, look.soft);
            put(day, 1424, 424, 400, 50);
            match = text(plain, 28, look.soft);
            match.setMaxLines(2);
            put(match, 1424, 660, 400, 90);
            if (!rtl) for (TextView t : new TextView[]{day, match}) t.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_END);
            play = new Tile(this, say("go"), true, u, 30, bold, this::go);
            play.lay(u, 320, 84);
            Drawable sign = getDrawable(R.drawable.play).mutate();
            sign.setTint(look.text);
            play.mark(sign, u);
            play.dress(look, u);
            put(play, 1504, 534, 320, 84);
            tools.clear();
            String[] names = {"find", "mind", "net", "panel", "power"};
            int[] marks = {R.drawable.find, R.drawable.mind, R.drawable.net, R.drawable.gear, R.drawable.power};
            Runnable[] does = {() -> studio("{\"find\":true}"), () -> studio("{\"mind\":true}"), () -> page(Settings.ACTION_WIFI_SETTINGS), this::settings, this::off};
            for (int i = 0; i < names.length; i++) {
                Tile t = new Tile(this, "", true, u, 30, bold, does[i]);
                t.setContentDescription(say(names[i]));
                t.lay(u, 64, 64);
                Drawable d = getDrawable(marks[i]).mutate();
                d.setTint(look.soft);
                t.mark(d, u);
                t.dress(look, u);
                put(t, EDGE + i * 88, 56, 64, 64);
                tools.add(t);
            }
            rows.clear();
            on = null;
            shelve(rtl);
            below(rtl);
            note = text(plain, 28, look.text);
            note.setGravity(Gravity.CENTER);
            note.setAlpha(0);
            android.graphics.drawable.GradientDrawable pill = new android.graphics.drawable.GradientDrawable();
            pill.setColor(look.field);
            pill.setCornerRadius(40 * u);
            note.setBackground(pill);
            note.setPadding(Math.round(40 * u), Math.round(20 * u), Math.round(40 * u), Math.round(20 * u));
            FrameLayout.LayoutParams low = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
            low.topMargin = Math.round(60 * u);
            note.setElevation(60 * u);
            frame.addView(note, low);
            if (first) {
                // The room lights up once, when the television is turned on.
                first = false;
                for (View v : new View[]{screen, clock, day, play, row}) {
                    v.setAlpha(0);
                    v.setTranslationY(26 * u);
                    v.animate().alpha(1).translationY(0).setDuration(620).setStartDelay(v == screen ? 60 : v == row ? 260 : 160).setInterpolator(Tile.EASE).start();
                }
            }
            if (stoodRow > 0 && stoodRow < rows.size()) {
                Row r = rows.get(stoodRow);
                climb(r);
                r.tiles.get(Math.min(stoodAt, r.tiles.size() - 1)).requestFocus();
            } else if (was >= 0 && was < apps.size()) apps.get(was).requestFocus();
            else play.requestFocus();
            if (sheet && columns == 5) every();
            if (!ask) offer();
        }
        tell();
        film();
    }

    private void shelve(boolean rtl) {
        row = new FrameLayout(this);
        row.setClipChildren(false);
        apps.clear();
        Tile own = new Tile(this, "Infinity Studio", false, u, 30, bold, () -> studio(null));
        Drawable banner = getDrawable(R.drawable.banner);
        own.picture(banner, true, u);
        apps.add(own);
        for (App a : all.subList(0, Math.min(12, all.size()))) {
            Tile t = tile(a);
            t.hold = () -> options(a);
            apps.add(t);
        }
        apps.add(new Tile(this, say("all"), false, u, 32, bold, this::every));
        for (int i = 0; i < apps.size(); i++) {
            Tile t = apps.get(i);
            if (t.getChildCount() == 0) t.lay(u, WIDE, TALL);
            t.dress(look, u);
            FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(WIDE * u), Math.round((TALL + 62) * u), Gravity.TOP | Gravity.LEFT);
            at.leftMargin = Math.round((rtl ? 1920 - EDGE - WIDE - i * STEP : EDGE + i * STEP) * u);
            row.addView(t, at);
        }
        put(row, 0, 812, 1920, 230);
        Row r = new Row();
        r.box = row;
        r.tiles = apps;
        r.y = 812;
        r.step = STEP;
        r.see = 5;
        rows.add(r);
    }

    /** The rows under the apps: the parts of Infinity Studio, what was begun, the channels that are loved, and the plugs. */
    private void below(boolean rtl) {
        float y = 1048;
        List<Tile> t = new ArrayList<>();
        String[] parts = {"movies", "series", "live", "sports", "lists", "mind"};
        int[] signs = {R.drawable.film, R.drawable.shows, R.drawable.tv, R.drawable.ball, R.drawable.list, R.drawable.mind};
        for (int i = 0; i < parts.length; i++) {
            String go = "mind".equals(parts[i]) ? "{\"mind\":true}" : "{\"page\":\"" + parts[i] + "\"}";
            t.add(key(say(parts[i]), signs[i], 264, 96, () -> studio(go)));
        }
        y += band(say("library"), t, 264, 96, y, 28, rtl);
        t = new ArrayList<>();
        for (int i = 0; i < films.length(); i++) {
            JSONObject f = films.optJSONObject(i);
            if (f == null) continue;
            int mine = i;
            Tile one = new Tile(this, f.optString("t"), false, u, 26, bold, () -> {
                film = mine;
                go();
            });
            one.lay(u, 190, 285);
            if (f.optLong("d") > 0 && f.optLong("at") > 0) one.past(f.optLong("at") / (float) f.optLong("d"), look.accent, u, 190);
            fill(one, f.optString("l"), true);
            t.add(one);
        }
        if (!t.isEmpty()) y += band(say("begun"), t, 190, 285, y, 34, rtl);
        t = new ArrayList<>();
        for (int i = 0; i < channels.length(); i++) {
            JSONObject c = channels.optJSONObject(i);
            if (c == null) continue;
            Tile one = new Tile(this, c.optString("t"), false, u, 26, bold, () -> {
                try {
                    studio(new JSONObject().put("live", c.optString("i")).toString());
                } catch (JSONException impossible) {
                    studio(null);
                }
            });
            one.lay(u, 210, 140);
            fill(one, c.optString("l"), false);
            t.add(one);
        }
        if (!t.isEmpty()) y += band(say("chans"), t, 210, 140, y, 28, rtl);
        t = new ArrayList<>();
        for (TvInputInfo one : inputs()) t.add(key(label(one), R.drawable.plug, 264, 96, () -> plug(one)));
        if (!t.isEmpty()) band(say("inputs"), t, 264, 96, y, 28, rtl);
    }

    private Tile key(String name, int sign, float w, float h, Runnable go) {
        Tile t = new Tile(this, name, true, u, 28, bold, go);
        t.lay(u, w, h);
        Drawable d = getDrawable(sign).mutate();
        d.setTint(look.text);
        t.mark(d, u);
        return t;
    }

    /** Lays one row and says how much of the page it takes. */
    private float band(String name, List<Tile> tiles, float w, float h, float y, float gap, boolean rtl) {
        Row r = new Row();
        r.tiles = tiles;
        r.y = y;
        r.step = w + gap;
        r.see = Math.max(1, (int) Math.floor((1728 - w) / r.step));
        r.box = new FrameLayout(this);
        r.box.setClipChildren(false);
        TextView title = text(bold, 28, look.text);
        title.setText(name);
        put(title, EDGE, y, 1728, 40);
        for (int i = 0; i < tiles.size(); i++) {
            Tile t = tiles.get(i);
            t.dress(look, u);
            FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(w * u), Math.round((h + 62) * u), Gravity.TOP | Gravity.LEFT);
            at.leftMargin = Math.round((rtl ? 1920 - EDGE - w - i * r.step : EDGE + i * r.step) * u);
            r.box.addView(t, at);
        }
        float down = tiles.get(0).keyed() ? 62 : 74;
        put(r.box, 0, y + down, 1920, h + 62);
        rows.add(r);
        return down + h + (tiles.get(0).keyed() ? 50 : 104);
    }

    /** Brings a row to the height of the eyes. Without one, the room comes back. */
    private void climb(Row to) {
        on = to;
        boolean deep = to != null && to != rows.get(0);
        if (stage == null) return;
        stage.animate().translationY(deep ? -(to.y - 330) * u : 0).setDuration(260).setInterpolator(Tile.EASE).start();
        dusk.animate().alpha(deep ? 0.8f : 0).setDuration(260).start();
        if (life != null) life.run(!deep && sheet == null);
    }

    private void fill(Tile to, String from, boolean whole) {
        if (!from.matches("https?://.*")) return;
        work.execute(() -> {
            Bitmap b = load(from, 380);
            if (b != null) main.post(() -> {
                if (!isDestroyed()) to.picture(new android.graphics.drawable.BitmapDrawable(getResources(), b), whole, u);
            });
        });
    }

    private Tile tile(App a) {
        return tile(a, false);
    }

    private Tile tile(App a, boolean shut) {
        Tile t = new Tile(this, a.name, false, u, 30, bold, () -> {
            if (shut) close();
            open(a.id);
        });
        t.picture(a.sign, a.banner, u);
        return t;
    }

    private Bitmap asset(String name) {
        try (InputStream in = getAssets().open(name)) {
            BitmapFactory.Options how = new BitmapFactory.Options();
            how.inPreferredConfig = Bitmap.Config.RGB_565;
            how.inDither = true;
            return BitmapFactory.decodeStream(in, null, how);
        } catch (IOException none) {
            return null;
        }
    }

    private void tell() {
        if (clock == null) return;
        Date now = new Date();
        clock.setText(new SimpleDateFormat(DateFormat.is24HourFormat(this) ? "H:mm" : "h:mm", Locale.ROOT).format(now));
        day.setText(new SimpleDateFormat("EEEE d MMMM", Locale.forLanguageTag("ar".equals(tongue) ? "ar-EG-u-nu-latn" : tongue)).format(now));
        match.setText(next);
    }

    /** What is lit is on the screen of the room: an app with its sign, or the film that goes on. */
    private void film() {
        if (screen == null || on != null && on != rows.get(0)) return;
        View lit = getCurrentFocus();
        JSONObject f = films.optJSONObject(film);
        play.say(f == null ? say("open") : say("go"));
        if (lit instanceof Tile && apps.contains(lit) && apps.indexOf(lit) > 0) {
            Tile t = (Tile) lit;
            screen.show(t.sign == null ? getDrawable(R.drawable.banner) : t.sign, t.name, "", 0);
            return;
        }
        if (f == null) {
            screen.show(banner(), "", "", 0);
            screen.setContentDescription(say("begin"));
            return;
        }
        long d = f.optLong("d"), at = f.optLong("at");
        String sub = f.optString("sub"), under = at > 30 && d > at ? say("stopped", Math.max(1, at / 60), Math.max(1, (d - at) / 60)) : "";
        if (sub.matches("\\d+×\\d+")) under = say("episode", (Object[]) sub.split("×"));
        String from = f.optString("l");
        Bitmap had = pictures.get(from);
        screen.show(had == null ? banner() : had, f.optString("t"), under, d > 0 ? at / (float) d : 0);
        if (had == null && !from.isEmpty()) fetch(from);
    }

    private Drawable banner;

    private Drawable banner() {
        if (banner == null) banner = getDrawable(R.drawable.banner);
        return banner;
    }

    private void fetch(String from) {
        if (!from.matches("https?://.*")) return;
        pictures.put(from, null);
        work.execute(() -> {
            Bitmap done = load(from, 1000);
            if (done != null) main.post(() -> {
                if (pictures.size() > 12) pictures.clear();
                pictures.put(from, done);
                if (!isDestroyed()) film();
            });
        });
    }

    /** A picture from the server of the subscription, no wider in memory than it will be seen. */
    private static Bitmap load(String from, int wide) {
        Bitmap b = null;
        HttpURLConnection line = null;
        try {
            line = (HttpURLConnection) new URL(from).openConnection();
            line.setConnectTimeout(8000);
            line.setReadTimeout(12000);
            if (line.getResponseCode() == 200) {
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                byte[] part = new byte[16384];
                try (InputStream in = line.getInputStream()) {
                    for (int n; all.size() < 12 << 20 && (n = in.read(part)) > 0; ) all.write(part, 0, n);
                }
                BitmapFactory.Options how = new BitmapFactory.Options();
                how.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(all.toByteArray(), 0, all.size(), how);
                how.inSampleSize = 1;
                while (how.outWidth / (how.inSampleSize * 2) >= wide) how.inSampleSize *= 2;
                how.inJustDecodeBounds = false;
                b = BitmapFactory.decodeByteArray(all.toByteArray(), 0, all.size(), how);
            }
        } catch (IOException | RuntimeException none) {
            // The sign of the app stays on the screen.
        } finally {
            if (line != null) line.disconnect();
        }
        return b;
    }

    /* ---- the keys, from the television's remote and from the phone ---- */

    @Override
    public boolean dispatchKeyEvent(KeyEvent it) {
        String k = switch (it.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_UP -> "up";
            case KeyEvent.KEYCODE_DPAD_DOWN -> "down";
            case KeyEvent.KEYCODE_DPAD_LEFT -> "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT -> "right";
            case KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER, KeyEvent.KEYCODE_BUTTON_A -> "ok";
            case KeyEvent.KEYCODE_ESCAPE, KeyEvent.KEYCODE_BUTTON_B -> "back";
            case KeyEvent.KEYCODE_MENU -> "menu";
            default -> null;
        };
        if (k == null) return super.dispatchKeyEvent(it);
        if ("ok".equals(k)) {
            // Held down it is another key, so it counts when it is let go.
            if (it.getAction() == KeyEvent.ACTION_DOWN) {
                if (it.getRepeatCount() == 0) pressed = it.getEventTime();
                else if (pressed > 0 && (it.isLongPress() || it.getEventTime() - pressed > 560)) {
                    pressed = 0;
                    press("hold");
                }
            } else if (pressed > 0) {
                pressed = 0;
                press("ok");
            }
            return true;
        }
        if (it.getAction() == KeyEvent.ACTION_DOWN && (it.getRepeatCount() == 0 || !k.matches("ok|back|menu") && it.getRepeatCount() % 2 == 0)) press(k);
        return true;
    }

    private float downX, downY;

    /** A finger or a mouse that pulls the page goes through it as the arrows do. */
    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent e) {
        if (e.getAction() == android.view.MotionEvent.ACTION_DOWN) {
            downX = e.getX();
            downY = e.getY();
        } else if (e.getAction() == android.view.MotionEvent.ACTION_UP) {
            float dx = e.getX() - downX, dy = e.getY() - downY, far = Math.max(Math.abs(dx), Math.abs(dy));
            if (far > 70 * u) {
                android.view.MotionEvent none = android.view.MotionEvent.obtain(e);
                none.setAction(android.view.MotionEvent.ACTION_CANCEL);
                super.dispatchTouchEvent(none);
                none.recycle();
                String k = Math.abs(dy) > Math.abs(dx) ? dy < 0 ? "down" : "up" : dx < 0 ? "right" : "left";
                for (int n = Math.max(1, Math.min(4, Math.round(far / (260 * u)))); n > 0; n--) press(k);
                return true;
            }
            if (moving >= 0) {
                settle(true);
                return true;
            }
        }
        return super.dispatchTouchEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(android.view.MotionEvent e) {
        if (e.getAction() == android.view.MotionEvent.ACTION_SCROLL) {
            float by = e.getAxisValue(android.view.MotionEvent.AXIS_VSCROLL);
            if (by != 0) press(by < 0 ? "down" : "up");
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    /** Nothing lies behind the first screen. Since the thirteenth Android the callback of onCreate hears this key instead. */
    @Override
    @SuppressWarnings("deprecation")
    @android.annotation.SuppressLint({"GestureBackNavigation", "MissingSuperCall"})
    public void onBackPressed() {
        press("back");
    }

    private void press(String k) {
        if (play == null) return;
        View was = getCurrentFocus();
        act(k);
        View now = getCurrentFocus();
        // The sound of the television's own keys, for those who have it on.
        if (now != null && now != was) now.playSoundEffect("ok".equals(k) ? android.view.SoundEffectConstants.CLICK : android.view.SoundEffectConstants.NAVIGATION_DOWN);
    }

    private void act(String k) {
        View lit = getCurrentFocus();
        int plain = "left".equals(k) ? -1 : "right".equals(k) ? 1 : 0, way = "ar".equals(tongue) ? -plain : plain;
        if (moving >= 0) {
            if (way != 0) shift(way);
            else if (k.matches("ok|back|down|up")) settle(true);
            return;
        }
        if ("back".equals(k)) {
            if (sheet != null) close();
            else {
                climb(null);
                slide(rows.get(0), 0);
                play.requestFocus();
                film();
            }
            return;
        }
        if ("hold".equals(k)) {
            if (lit instanceof Tile && ((Tile) lit).hold != null) ((Tile) lit).hold.run();
            return;
        }
        if ("ok".equals(k)) {
            if (lit instanceof Tile) ((Tile) lit).go.run();
            else play.requestFocus();
            return;
        }
        if (sheet != null) {
            int at = list.indexOf(lit);
            if (plain != 0 && lit instanceof Tile && ((Tile) lit).turn != null) {
                ((Tile) lit).turn.accept(plain);
                return;
            }
            int to = at + (way != 0 ? columns == 1 ? 0 : way : "down".equals(k) ? columns : "up".equals(k) ? -columns : 0);
            if (at < 0) to = 0;
            if (to >= list.size() && at / columns < (list.size() - 1) / columns) to = list.size() - 1;
            if (to >= 0 && to < list.size() && !(way != 0 && to / columns != at / columns)) list.get(to).requestFocus();
            return;
        }
        if ("menu".equals(k)) {
            if (lit instanceof Tile && ((Tile) lit).hold != null) ((Tile) lit).hold.run();
            else settings();
            return;
        }
        Row in = null;
        for (Row r : rows) if (lit instanceof Tile && r.tiles.contains(lit)) in = r;
        int tool = lit instanceof Tile ? tools.indexOf(lit) : -1;
        if (in != null) {
            int at = in.tiles.indexOf(lit), line = rows.indexOf(in);
            if (way != 0 && at + way >= 0 && at + way < in.tiles.size()) {
                slide(in, at + way);
                in.tiles.get(at + way).requestFocus();
            } else if ("down".equals(k) || "up".equals(k)) {
                in.last = (Tile) lit;
                int to = line + ("down".equals(k) ? 1 : -1);
                if (to < 0) play.requestFocus();
                else if (to < rows.size()) step(rows.get(to));
            }
        } else if (tool >= 0) {
            // They stand at the left in every language.
            if ("down".equals(k) || plain > 0 && tool == tools.size() - 1) play.requestFocus();
            else if (plain != 0 && tool + plain >= 0) tools.get(tool + plain).requestFocus();
        } else {
            if ("down".equals(k)) step(rows.get(0));
            else if ("up".equals(k)) tools.get(tools.size() - 1).requestFocus();
            else if (way != 0 && film + way >= 0 && film + way < films.length()) film += way;
        }
        film();
    }

    /** Into a row, where the person was in it the last time. */
    private void step(Row to) {
        climb(to);
        Tile t = to.last != null && to.tiles.contains(to.last) ? to.last : to.tiles.get(0);
        slide(to, to.tiles.indexOf(t));
        t.requestFocus();
    }

    /* ---- one app: its place, and whether it is seen here ---- */

    private void options(App a) {
        List<Tile> t = new ArrayList<>();
        t.add(line(say("open"), R.drawable.play, "", () -> open(a.id)));
        if (all.indexOf(a) >= 0 && all.indexOf(a) < 12) t.add(line(say("move"), R.drawable.grid, "", () -> take(a)));
        if (all.indexOf(a) > 0) t.add(line(say("front"), R.drawable.house, "", () -> {
            all.remove(a);
            all.add(0, a);
            ordered();
        }));
        t.add(line(say("hide"), R.drawable.moon, "", () -> {
            hidden.put(a.id);
            keep("hidden", hidden);
        }));
        t.add(line(say("info"), R.drawable.gear, "", () -> about(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, a.id)));
        boolean own = false;
        try {
            own = (getPackageManager().getApplicationInfo(a.id, 0).flags & ApplicationInfo.FLAG_SYSTEM) == 0;
        } catch (PackageManager.NameNotFoundException gone) {
            // It was taken away meanwhile.
        }
        if (own) t.add(line(say("remove"), R.drawable.power, "", () -> about(Intent.ACTION_DELETE, a.id)));
        sheet(a.name, t, 1, WIDTH, 84);
    }

    private void about(String what, String app) {
        try {
            startActivity(new Intent(what, Uri.parse("package:" + app)));
        } catch (RuntimeException none) {
            note(say("refused"));
        }
    }

    private void ordered() {
        JSONArray list = new JSONArray();
        for (App a : all) list.put(a.id);
        order = list;
        keep("order", list);
    }

    /** The app is in the hand: the arrows carry it along the row. */
    private void take(App a) {
        moving = all.indexOf(a);
        climb(rows.get(0));
        slide(rows.get(0), moving + 1);
        apps.get(moving + 1).requestFocus();
        apps.get(moving + 1).animate().translationY(-22 * u).setDuration(160).start();
        note(say("moving"));
    }

    private void shift(int way) {
        int to = moving + way;
        if (to < 0 || to >= Math.min(12, all.size())) return;
        java.util.Collections.swap(all, moving, to);
        Tile one = apps.get(moving + 1), other = apps.get(to + 1);
        java.util.Collections.swap(apps, moving + 1, to + 1);
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) one.getLayoutParams(), q = (FrameLayout.LayoutParams) other.getLayoutParams();
        int left = p.leftMargin;
        p.leftMargin = q.leftMargin;
        q.leftMargin = left;
        one.setLayoutParams(p);
        other.setLayoutParams(q);
        other.setTranslationX(p.leftMargin - q.leftMargin);
        other.animate().translationX(0).setDuration(180).setInterpolator(Tile.EASE).start();
        moving = to;
        slide(rows.get(0), to + 1);
    }

    /** Lets go of the app. */
    private void settle(boolean save) {
        if (moving < 0) return;
        if (moving + 1 < apps.size()) apps.get(moving + 1).animate().translationY(0).setDuration(160).start();
        moving = -1;
        if (!save) return;
        ordered();
        drawn = seen();
    }

    private void slide(Row in, int to) {
        float by = Math.max(0, to - in.see + 1) * in.step * u;
        in.box.animate().translationX("ar".equals(tongue) ? by : -by).setDuration(260).setInterpolator(Tile.EASE).start();
    }

    /* ---- where the keys lead ---- */

    private void go() {
        JSONObject f = films.optJSONObject(film);
        if (f == null) {
            studio(null);
            return;
        }
        try {
            studio(new JSONObject().put("i", f.optString("i")).put("k", f.optString("k")).put("acc", f.optString("acc")).toString());
        } catch (JSONException impossible) {
            studio(null);
        }
    }

    private void studio(String go) {
        Intent it = new Intent(Intent.ACTION_MAIN).setClassName(STUDIO, STUDIO + ".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (go != null) it.putExtra("go", go);
        try {
            startActivity(it);
        } catch (RuntimeException none) {
            note(say("missing"));
        }
    }

    private void open(String name) {
        if (name == null) return;
        PackageManager has = getPackageManager();
        Intent it = has.getLeanbackLaunchIntentForPackage(name);
        if (it == null) it = has.getLaunchIntentForPackage(name);
        try {
            if (it == null) throw new android.content.ActivityNotFoundException();
            startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException none) {
            note(say("refused"));
        }
    }

    private boolean page(String action) {
        try {
            startActivity(new Intent(action));
            return true;
        } catch (RuntimeException none) {
            try {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            } catch (RuntimeException never) {
                note(say("refused"));
            }
            return false;
        }
    }

    private void note(String text) {
        if (note == null) return;
        note.setText(text);
        note.bringToFront();
        note.animate().alpha(1).setDuration(180).start();
        if (gone != null) main.removeCallbacks(gone);
        gone = () -> note.animate().alpha(0).setDuration(240).start();
        main.postDelayed(gone, 3600);
    }

    /* ---- the plugs of the television ---- */

    private List<TvInputInfo> inputs() {
        List<TvInputInfo> out = new ArrayList<>();
        TvInputManager all = (TvInputManager) getSystemService(Context.TV_INPUT_SERVICE);
        if (all != null) try {
            for (TvInputInfo one : all.getTvInputList()) if (one.isPassthroughInput() && !one.isHidden(this)) out.add(one);
        } catch (RuntimeException none) {
            // This box has no plugs.
        }
        return out;
    }

    private String label(TvInputInfo one) {
        CharSequence own = one.loadCustomLabel(this);
        return String.valueOf(own == null || own.length() == 0 ? one.loadLabel(this) : own);
    }

    private void plug(TvInputInfo one) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(one.getId())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException none) {
            note(say("refused"));
        }
    }

    private void sources() {
        List<Tile> t = new ArrayList<>();
        for (TvInputInfo one : inputs()) t.add(line(label(one), R.drawable.plug, "", () -> plug(one)));
        if (t.isEmpty()) note(say("refused"));
        else sheet(say("inputs"), t, 1, WIDTH, 84);
    }

    /** A line of a list. It leads on, and the list closes behind it. */
    private Tile line(String name, int sign, String now, Runnable go) {
        return stay(name, sign, now, () -> {
            close();
            go.run();
        });
    }

    private Tile stay(String name, int sign, String now, Runnable go) {
        Tile t = new Tile(this, name, true, u, 30, bold, go);
        t.lay(u, WIDTH, 84);
        t.line(getDrawable(sign).mutate(), now, plain, u);
        return t;
    }

    /* ---- the controls of the television ---- */

    private String net() {
        android.net.ConnectivityManager c = getSystemService(android.net.ConnectivityManager.class);
        android.net.NetworkCapabilities n = c == null ? null : c.getNetworkCapabilities(c.getActiveNetwork());
        if (n == null || !n.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)) return say("offline");
        return say(n.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET) ? "cable" : "wifi");
    }

    /** By the choice of Android, or by the hand, which opens this screen over the maker's own. */
    private boolean isFirst() {
        if (hand && front) return true;
        ResolveInfo now = getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return now != null && now.activityInfo.packageName.equals(getPackageName());
    }

    private String bed() {
        return sleep <= 0 ? say("never") : say("minutes", sleep);
    }

    private static final int[] BEDS = {0, 15, 30, 45, 60, 90, 120};
    private Runnable bedding;

    private void settings() {
        List<Tile> t = new ArrayList<>();
        boolean first = isFirst();
        if (!first) t.add(line(say("first"), R.drawable.house, "", this::first));
        android.media.AudioManager sound = getSystemService(android.media.AudioManager.class);
        if (sound != null && !sound.isVolumeFixed()) {
            int most = Math.max(1, sound.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC));
            java.util.function.Supplier<String> now = () -> {
                int v = sound.getStreamVolume(android.media.AudioManager.STREAM_MUSIC);
                return v == 0 || sound.isStreamMute(android.media.AudioManager.STREAM_MUSIC) ? say("quiet") : v * 100 / most + "%";
            };
            Tile[] one = new Tile[1];
            one[0] = stay(say("sound"), R.drawable.sound, now.get(), () -> {
                sound.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.ADJUST_TOGGLE_MUTE, 0);
                one[0].state(now.get());
            });
            one[0].turn = way -> {
                sound.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC, way > 0 ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER, 0);
                one[0].state(now.get());
            };
            t.add(one[0]);
        }
        Tile[] bed = new Tile[1];
        java.util.function.IntConsumer turn = way -> {
            int at = 0;
            for (int i = 0; i < BEDS.length; i++) if (BEDS[i] < sleep || BEDS[i] == sleep) at = i;
            sleep = BEDS[(at + way + BEDS.length) % BEDS.length];
            bed[0].state(bed());
            if (bedding != null) main.removeCallbacks(bedding);
            bedding = () -> {
                ContentValues v = new ContentValues();
                v.put("sleep", sleep);
                tell(v, done -> {
                    if (done || sleep == 0) return;
                    sleep = 0;
                    bed[0].state(bed());
                    needHand();
                });
            };
            main.postDelayed(bedding, 900);
        };
        bed[0] = stay(say("sleep"), R.drawable.moon, bed(), () -> turn.accept(1));
        bed[0].turn = turn;
        t.add(bed[0]);
        t.add(line(say("net"), R.drawable.net, net(), () -> page(Settings.ACTION_WIFI_SETTINGS)));
        t.add(line(say("blue"), R.drawable.blue, "", () -> page(Settings.ACTION_BLUETOOTH_SETTINGS)));
        t.add(line(say("picture"), R.drawable.frame, "", () -> page(Settings.ACTION_DISPLAY_SETTINGS)));
        t.add(line(say("voice"), R.drawable.sound, "", () -> page(Settings.ACTION_SOUND_SETTINGS)));
        t.add(line(say("dream"), R.drawable.moon, "", () -> page(Settings.ACTION_DREAM_SETTINGS)));
        android.os.StatFs disk = new android.os.StatFs(android.os.Environment.getDataDirectory().getPath());
        t.add(line(say("disk"), R.drawable.disk, say("space", String.format(Locale.ROOT, "%.1f", disk.getAvailableBytes() / 1e9)), () -> page(Settings.ACTION_INTERNAL_STORAGE_SETTINGS)));
        int away = every.size() - all.size();
        if (away > 0) t.add(line(say("away"), R.drawable.grid, String.valueOf(away), this::away));
        t.add(line(say("tv"), R.drawable.gear, "", () -> page(Settings.ACTION_SETTINGS)));
        if (first) t.add(line(say("first"), R.drawable.house, say("is-first"), () -> page(Settings.ACTION_HOME_SETTINGS)));
        t.add(line(say("power"), R.drawable.power, "", this::off));
        sheet(say("panel"), t, 1, WIDTH, 84);
    }

    private void away() {
        List<Tile> t = new ArrayList<>();
        for (App a : every) if (!all.contains(a)) t.add(line(a.name, R.drawable.grid, say("show"), () -> {
            JSONArray left = new JSONArray();
            for (int i = 0; i < hidden.length(); i++) if (!a.id.equals(hidden.optString(i))) left.put(hidden.optString(i));
            hidden = left;
            keep("hidden", left);
        }));
        sheet(say("away"), t, 1, WIDTH, 84);
    }

    private void needHand() {
        note(say("hand-need"));
        main.postDelayed(() -> page(Settings.ACTION_ACCESSIBILITY_SETTINGS), 2600);
    }

    private void off() {
        ContentValues v = new ContentValues();
        v.put("power", true);
        tell(v, done -> {
            if (!done) needHand();
        });
    }

    /** Asked once: whether this is to be the first screen. */
    private void offer() {
        ask = true;
        if (isFirst() || getPreferences(MODE_PRIVATE).getBoolean("asked", false)) return;
        main.postDelayed(() -> {
            if (isDestroyed() || sheet != null || !hasWindowFocus()) return;
            getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            sheet(say("first-ask"), new ArrayList<>(List.of(line(say("first"), R.drawable.house, "", this::first), line(say("later"), R.drawable.moon, "", () -> {
            }))), 1, WIDTH, 84);
        }, 1400);
    }

    /** Some televisions let the person choose. On the others the hand of Infinity Studio opens this screen with the home key. */
    private void first() {
        ContentValues v = new ContentValues();
        v.put("front", true);
        // Without Infinity Studio only the choice of the television is left.
        tell(v, done -> {
        });
        // Most televisions give their own first screen a rank that no choice of the person comes over. There the hand is the way.
        boolean free = new Intent(Settings.ACTION_HOME_SETTINGS).resolveActivity(getPackageManager()) != null;
        for (ResolveInfo one : getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) if (one.priority > 0) free = false;
        String way = free ? Settings.ACTION_HOME_SETTINGS : Settings.ACTION_ACCESSIBILITY_SETTINGS;
        note(say(free ? "first-said" : "hand-said"));
        // The words are read first, then the page of the television covers them.
        main.postDelayed(() -> page(way), 2600);
    }

    private void every() {
        List<Tile> t = new ArrayList<>();
        for (App a : all) {
            Tile one = tile(a, true);
            one.lay(u, WIDE, TALL);
            one.hold = () -> options(a);
            t.add(one);
        }
        if (t.isEmpty()) return;
        sheet(say("all"), t, 5, WIDE, TALL + 70);
    }

    private void sheet(String name, List<Tile> tiles, int columns, float w, float h) {
        View lit = getCurrentFocus();
        Tile from = sheet != null ? back : lit instanceof Tile ? (Tile) lit : null;
        close();
        if (tiles.isEmpty()) return;
        back = from;
        this.columns = columns;
        list = tiles;
        boolean rtl = "ar".equals(tongue);
        sheet = new FrameLayout(this);
        sheet.setClipChildren(false);
        sheet.setClickable(true);
        sheet.setBackgroundColor(look.night & 0xffffff | 0xf2000000);
        sheet.setElevation(40 * u);
        FrameLayout inside = new FrameLayout(this);
        inside.setClipChildren(false);
        TextView title = text(bold, 46, look.text);
        title.setText(name);
        FrameLayout.LayoutParams top = new FrameLayout.LayoutParams(Math.round(1728 * u), Math.round(70 * u), Gravity.TOP | Gravity.LEFT);
        top.leftMargin = Math.round(EDGE * u);
        top.topMargin = Math.round(80 * u);
        inside.addView(title, top);
        float gapX = columns == 1 ? 0 : (1728 - columns * w) / (columns - 1), gapY = columns == 1 ? 24 : 26;
        for (int i = 0; i < tiles.size(); i++) {
            Tile t = tiles.get(i);
            t.dress(look, u);
            FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(w * u), Math.round(h * u), Gravity.TOP | Gravity.LEFT);
            float x = i % columns * (w + gapX);
            at.leftMargin = Math.round((rtl ? 1920 - EDGE - w - x : EDGE + x) * u);
            at.topMargin = Math.round((200 + i / columns * (h + gapY)) * u);
            inside.addView(t, at);
            int line = i / columns;
            t.setOnFocusChangeListener((v, on) -> {
                if (on) inside.animate().translationY(-Math.max(0, line - (columns == 1 ? 6 : 2)) * (h + gapY) * u).setDuration(240).setInterpolator(Tile.EASE).start();
            });
        }
        // The sheet is as tall as what is in it, so that the last line may come up.
        sheet.addView(inside, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, Math.round(Math.max(1080, 260 + (tiles.size() / columns + 1) * (h + gapY)) * u), Gravity.TOP | Gravity.LEFT));
        frame.addView(sheet, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        sheet.setAlpha(0);
        sheet.animate().alpha(1).setDuration(200).start();
        life.run(false);
        tiles.get(0).requestFocus();
    }

    private void close() {
        if (sheet == null) return;
        View s = sheet;
        sheet = null;
        led = "";
        list = new ArrayList<>();
        s.animate().cancel();
        frame.removeView(s);
        life.run(on == null || on == rows.get(0));
        if (back != null && back.isAttachedToWindow()) back.requestFocus();
        else if (play != null) play.requestFocus();
        film();
    }
}
