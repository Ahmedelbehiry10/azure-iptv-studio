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
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.fonts.Font;
import android.graphics.fonts.FontFamily;
import android.graphics.fonts.FontStyle;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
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

import com.ahmedelbehiry.glass.Orb;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The first screen of the television: a display over its whole width, what was begun, the apps on their belt, and the matches of the day. */
public final class Home extends Activity {
    static final String STUDIO = "com.ahmedelbehiry.infinitystudio", LOADER = "com.esaba.downloader";
    private static final String PERMIT = STUDIO + ".permission.HOME", KEY = STUDIO + ".KEY";
    private static final Uri SHELF = Uri.parse("content://" + STUDIO + ".shelf/now");
    /** While the person has made no order of their own, these stand first. */
    private static final List<String> KNOWN = List.of("com.google.android.youtube.tv", "com.amazon.firetv.youtube", "com.netflix.ninja", "net.mbc.shahidTV", "net.mbc.shahid", LOADER, "com.amazon.amazonvideo.livingroom", "com.disney.disneyplus", "com.apple.atve.androidtv.appletv", "com.spotify.tv.android");
    static final int EDGE = 96;

    static final class App {
        String id, name;
        Drawable sign;
        boolean banner, missing;
        /** 1 films and video, 2 games, 3 the rest. */
        int kind = 3;
    }

    /** What stands side by side on the page, and how far the page goes up to show it. */
    private static final class Row {
        List<View> things = new ArrayList<>();
        FrameLayout box;
        float up, step;
        int see = 99, at;
    }

    /** What lies over the page: a list at the side, a page of its own, or the pad of the secret number. */
    static final class Layer {
        FrameLayout view, inside;
        List<Tile> tiles = new ArrayList<>();
        View back;
        View board;
        String kind = "";
        float low = 1010;
        Runnable gone;
    }

    final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newFixedThreadPool(3);
    private final Map<String, Hero.Pic> pictures = new LinkedHashMap<>(8, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Hero.Pic> e) {
            return size() > 8;
        }
    };
    private final Set<String> asked = new HashSet<>();
    private final Map<String, App> signs = new HashMap<>();
    private FrameLayout frame, stage, about;
    private final ArrayDeque<Layer> layers = new ArrayDeque<>();
    private final List<Row> rows = new ArrayList<>();
    private Row bar, keys, shelfRow, beltRow, gameRow, on;
    private int moving = -1;
    private long pressed;
    private JSONArray order = new JSONArray(), hidden = new JSONArray();
    int sleep;
    private boolean hand, front, ask;
    private Hero hero;
    private Belt belt;
    private TextView clock, day, title, plot, left, note;
    private android.widget.LinearLayout facts, past;
    private Tile.Gone gone1;
    private Ring ring;
    private View flies;
    private Tile net;
    private Tile play, more;
    private int film, turn;
    float u = 1;
    Look look = Look.of("", "");
    private String worn = "";
    /** The colour that Infinity Studio wears. */
    private String dyed = "";
    private String tongue = "ar", dressed = "", drawn = "";
    private JSONArray films = new JSONArray(), games = new JSONArray();
    private final List<Match> cards = new ArrayList<>();
    Typeface plain, bold;
    /** Every app, and those that the person wants to see. */
    List<App> every = new ArrayList<>(), all = new ArrayList<>();
    private boolean first = true;
    private Runnable gone;
    Own own;
    Diary diary;
    private Tones tones;
    private Control control;
    private Mind mind;
    Blue blue;
    Fresh fresh;
    private Hero.Pic room;
    private String roomed = "";

    private final BroadcastReceiver ticks = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            if (!look().key().equals(look.key())) draw();
            else tell();
            fresh.look();
        }
    }, keysOf = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            String k = String.valueOf(it.getStringExtra("key"));
            // Whoever sent it learns that this screen is seen and takes it.
            if (isOrderedBroadcast()) setResultCode(RESULT_OK);
            if (play == null) return;
            if ("studio".equals(k)) studio(null);
            else if ("open".equals(k)) open(it.getStringExtra("app"));
            else if ("ear".equals(k)) mind.phone(String.valueOf(it.getStringExtra("ear")));
            else if ("ask".equals(k)) mind.ask(String.valueOf(it.getStringExtra("words")));
            else if (k.matches("inputs|panel|control|apps|mind|app:.*")) lead(k);
            else press(k);
        }
    }, packs = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent it) {
            synchronized (signs) {
                signs.clear();
            }
            read();
        }
    };
    private final ConnectivityManager.NetworkCallback line = new ConnectivityManager.NetworkCallback() {
        @Override
        public void onCapabilitiesChanged(android.net.Network n, NetworkCapabilities can) {
            main.post(Home.this::tell);
        }

        @Override
        public void onLost(android.net.Network n) {
            main.post(Home.this::tell);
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
        plain = letters(this, 400);
        bold = letters(this, 600);
        own = Own.of(this);
        diary = new Diary(this);
        diary.arm();
        control = new Control(this);
        mind = new Mind(this);
        blue = new Blue(this);
        fresh = new Fresh(this);
        // A television that has just been turned on is greeted, and only then.
        tones = new Tones(this, own.on("greet", true) && SystemClock.elapsedRealtime() < 180000 && saved == null);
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
            JSONObject had = new JSONObject(box().getString("shelf", "{}"));
            take(had);
        } catch (JSONException none) {
            // The first time there is nothing.
        }
        asked(getIntent());
    }

    /** The phone asked for the plugs or for the controls. */
    private void asked(Intent it) {
        String go = it == null ? null : Intent.ACTION_ASSIST.equals(it.getAction()) ? "mind" : it.getStringExtra("go");
        if (go == null) return;
        it.removeExtra("go");
        it.setAction(Intent.ACTION_MAIN);
        main.postDelayed(() -> lead(go), 400);
    }

    private android.content.SharedPreferences box() {
        return getSharedPreferences("Home", MODE_PRIVATE);
    }

    private String led = "";

    private void lead(String k) {
        // It may be told twice, by the word and by the page that opens.
        if (play == null || isDestroyed() || !layers.isEmpty() && k.equals(led)) return;
        shutAll();
        if ("inputs".equals(k)) sources();
        else if ("panel".equals(k)) panel();
        else if ("control".equals(k)) control.open(0);
        else if ("apps".equals(k)) every(0);
        else if ("mind".equals(k)) mind.open("", "", 0);
        else if (k.startsWith("app:")) open(k.substring(4));
        led = k;
    }

    /** The letters of the app, with the ones of the television behind them. */
    static Typeface letters(android.content.Context app, int weight) {
        if (Build.VERSION.SDK_INT >= 29) try {
            Typeface.CustomFallbackBuilder made = null;
            for (String f : new String[]{"alexandria-ar.ttf", "alexandria.ttf"}) {
                FontFamily one = new FontFamily.Builder(new Font.Builder(app.getAssets(), f).setFontVariationSettings("'wght' " + weight).setWeight(weight).build()).build();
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
        ContextCompat.registerReceiver(this, keysOf, new IntentFilter(KEY), PERMIT, null, ContextCompat.RECEIVER_EXPORTED);
        IntentFilter packs = new IntentFilter(Intent.ACTION_PACKAGE_ADDED);
        packs.addAction(Intent.ACTION_PACKAGE_REMOVED);
        packs.addDataScheme("package");
        ContextCompat.registerReceiver(this, this.packs, packs, ContextCompat.RECEIVER_NOT_EXPORTED);
        try {
            getContentResolver().registerContentObserver(SHELF, true, shelf);
        } catch (RuntimeException none) {
            // Infinity Studio is not there yet.
        }
        ConnectivityManager c = getSystemService(ConnectivityManager.class);
        if (c != null) c.registerDefaultNetworkCallback(line);
        seen = true;
        fresh.seen(true);
        tell();
        run();
        read();
        main.removeCallbacks(scores);
        main.postDelayed(scores, 3000);
        main.removeCallbacks(roll);
        main.postDelayed(roll, ROLL);
    }

    @Override
    protected void onStop() {
        unregisterReceiver(ticks);
        unregisterReceiver(keysOf);
        unregisterReceiver(packs);
        getContentResolver().unregisterContentObserver(shelf);
        ConnectivityManager c = getSystemService(ConnectivityManager.class);
        if (c != null) c.unregisterNetworkCallback(line);
        seen = false;
        fresh.seen(false);
        if (flies != null) {
            frame.removeView(flies);
            flies = null;
        }
        mind.quiet();
        run();
        main.removeCallbacks(scores);
        main.removeCallbacks(roll);
        super.onStop();
    }

    /** Whether this screen is in front of the person now. */
    static volatile boolean seen;

    /** What moves does so only while it is seen. */
    private void run() {
        if (hero == null) return;
        boolean moves = seen && layers.isEmpty() && own.on("motion", true);
        hero.run(moves && (on == null || on.up == 0));
        for (Match m : cards) m.run(moves && on != null && on.up > 0);
    }

    @Override
    protected void onDestroy() {
        work.shutdownNow();
        tones.close();
        mind.end();
        fresh.end();
        blue.end();
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int which, String[] what, int[] how) {
        super.onRequestPermissionsResult(which, what, how);
        if (which == 7 && how.length > 0 && how[0] == PackageManager.PERMISSION_GRANTED && mind.shown()) mind.listen();
        if (which == Blue.ASK) blue.allowed();
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int which, int how, Intent it) {
        super.onActivityResult(which, how, it);
        if (which == Blue.ASK) blue.turned(how);
    }

    /** The home key brings the person back to where this screen begins. */
    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        settle(true);
        shutAll();
        toTop();
        asked(it);
    }

    private void toTop() {
        if (play == null) return;
        climb(keys);
        play.requestFocus();
        about();
    }

    String say(String key, Object... with) {
        return Words.of(key, tongue(), with);
    }

    String tongue() {
        String own = this.own.text("tongue", "");
        return own.isEmpty() ? tongue : own;
    }

    private boolean rtl() {
        return "ar".equals(tongue());
    }

    /** The look that is right at this hour, or the one of the Studio, or the one that was chosen. */
    private Look look() {
        Look l;
        String tone = own.text("tone", "gold");
        if (own.on("follow", false)) l = Look.of(worn, dyed.isEmpty() ? tone : dyed);
        else if (own.on("auto", false)) {
            int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
            l = Look.of(h >= 6 && h < 18 ? "light" : "night", tone);
        } else l = Look.of(own.text("look", "night"), tone);
        return own.on("sharp", false) ? l.sharp() : l;
    }

    /** What the person chose is kept here, and told to Infinity Studio for its safe copy. */
    void choose(String what, Object v) {
        own.put(what, v);
        pass();
    }

    void pass() {
        ContentValues x = new ContentValues();
        x.put("own", own.out());
        tell(x, done -> {
        });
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
            JSONArray first = x == null ? had("order") : x.optJSONArray("order"), away = x == null ? had("hidden") : x.optJSONArray("hidden");
            List<App> found = look(first);
            JSONObject got = x;
            main.post(() -> {
                if (mine != turn || isDestroyed()) return;
                if (moving >= 0) return;
                boolean told = got != null && got.has("own") && own.take(got.optJSONObject("own"));
                if (told) dressed = "";
                else if (got != null && got.has("own") && got.optJSONObject("own") != null && got.optJSONObject("own").optLong("at") < own.at()) pass();
                hidden = away == null ? new JSONArray() : away;
                order = first == null ? new JSONArray() : first;
                every = found;
                String out = hidden.toString();
                all = new ArrayList<>();
                for (App a : found) if (!out.contains('"' + a.id + '"')) all.add(a);
                if (got != null) {
                    box().edit().putString("shelf", got.toString()).apply();
                    take(got);
                }
                if (belt == null || !drawn.equals(seen())) dressed = "";
                draw();
            });
        });
    }

    /** Everything that the page is made of. While it is the same, nothing is drawn anew. */
    private String seen() {
        StringBuilder s = new StringBuilder(names(all).toString()).append(every.size());
        for (int i = 0; i < films.length(); i++) {
            JSONObject f = films.optJSONObject(i);
            if (f != null) s.append(f.optString("i")).append(f.optString("t")).append(f.optString("w")).append(f.optLong("at") / 60);
        }
        for (int i = 0; i < games.length(); i++) if (games.optJSONObject(i) != null) s.append(games.optJSONObject(i).optString("id"));
        return s.toString();
    }

    /** What is kept here while Infinity Studio is not on the television. */
    private JSONArray had(String what) {
        try {
            return new JSONArray(box().getString(what, "[]"));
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
        box().edit().putString(what, text).apply();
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
        worn = s.optString("look");
        dyed = s.optString("tone");
        tongue = s.optString("tongue", "ar");
        films = s.optJSONArray("rows") == null ? new JSONArray() : s.optJSONArray("rows");
        film = Math.min(film, Math.max(0, films.length() - 1));
        JSONArray g = s.optJSONArray("games");
        games = new JSONArray();
        long now = System.currentTimeMillis();
        Calendar end = Calendar.getInstance();
        end.add(Calendar.DAY_OF_YEAR, 2);
        end.set(Calendar.HOUR_OF_DAY, 0);
        end.set(Calendar.MINUTE, 0);
        // Some days are told ahead. What is past goes, and what is after tomorrow waits.
        for (int i = 0; g != null && i < g.length() && games.length() < 10; i++) {
            JSONObject m = g.optJSONObject(i);
            if (m != null && m.optLong("at") > now - 6 * 3600000L && m.optLong("at") < end.getTimeInMillis()) games.put(m);
        }
        sleep = x.optInt("sleep");
        hand = x.optBoolean("hand");
        front = x.optBoolean("front");
        for (Match m : cards) for (int i = 0; i < games.length(); i++) if (games.optJSONObject(i).optString("id").equals(m.it.optString("id"))) m.tell(games.optJSONObject(i));
    }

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
                int kind = w.getValue().applicationInfo.category;
                a.kind = kind == ApplicationInfo.CATEGORY_VIDEO || kind == ApplicationInfo.CATEGORY_AUDIO ? 1 : kind == ApplicationInfo.CATEGORY_GAME || (w.getValue().applicationInfo.flags & ApplicationInfo.FLAG_IS_GAME) != 0 ? 2 : KNOWN.contains(a.id) && !LOADER.equals(a.id) ? 1 : 3;
                synchronized (signs) {
                    signs.put(a.id, a);
                }
            }
            out.add(a);
        }
        if (!ways.containsKey(LOADER)) {
            // The person wants it here from the first day. Until it is there, its tile leads to where it is had.
            App a = new App();
            a.id = LOADER;
            a.name = "Downloader";
            a.sign = getDrawable(R.drawable.down);
            a.missing = true;
            out.add(a);
        }
        out.sort((a, b) -> {
            int d = Integer.compare(place.getOrDefault(a.id, 9999), place.getOrDefault(b.id, 9999));
            return d != 0 ? d : a.name.compareToIgnoreCase(b.name);
        });
        return out;
    }

    /* ---- the page ---- */

    /** Lays a view at a distance from the side where reading begins. */
    void put(FrameLayout in, View v, float start, float y, float w, float h) {
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(w * u), h < 0 ? FrameLayout.LayoutParams.WRAP_CONTENT : Math.round(h * u), Gravity.TOP | Gravity.LEFT);
        at.leftMargin = Math.round((rtl() ? 1920 - start - w : start) * u);
        at.topMargin = Math.round(y * u);
        in.addView(v, at);
    }

    TextView text(Typeface face, float size, int colour) {
        TextView t = new TextView(this);
        t.setTypeface(face);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, Look.size(size) * u);
        t.setTextColor(colour);
        t.setIncludeFontPadding(false);
        // The dots under the letters need room of their own, or they are cut.
        t.setPadding(0, 0, 0, Math.round(size * 0.24f * u));
        t.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_START);
        return t;
    }

    private float wide(String s, Typeface face, float size) {
        android.graphics.Paint p = new android.graphics.Paint();
        p.setTypeface(face);
        p.setTextSize(Look.size(size));
        return p.measureText(s);
    }

    Drawable sign(int which) {
        return getDrawable(which).mutate();
    }

    /** Something of a setting that this whole page is made of has changed. Another look opens like a circle from where the person chose it. */
    void redraw(Runnable then) {
        Runnable now = () -> {
            dressed = "";
            draw();
            if (then != null) then.run();
        };
        View lit = getCurrentFocus();
        if (look().key().equals(look.key()) || !own.on("motion", true) || !seen || lit == null || frame.getWidth() == 0) {
            now.run();
            return;
        }
        int[] at = new int[2];
        lit.getLocationInWindow(at);
        float x = at[0] + lit.getWidth() / 2f, y = at[1] + lit.getHeight() / 2f;
        Bitmap was = Bitmap.createBitmap(frame.getWidth(), frame.getHeight(), Bitmap.Config.ARGB_8888);
        boolean[] done = {false};
        java.util.function.IntConsumer go = how -> {
            if (done[0] || isDestroyed()) return;
            done[0] = true;
            now.run();
            if (how != android.view.PixelCopy.SUCCESS) return;
            Wipe over = new Wipe(this, was, x, y);
            over.setElevation(90 * u);
            frame.addView(over, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            over.go(frame.getWidth(), frame.getHeight());
        };
        try {
            android.view.PixelCopy.request(getWindow(), was, go::accept, main);
            // A picture that does not come holds nothing up.
            main.postDelayed(() -> go.accept(-1), 400);
        } catch (IllegalArgumentException none) {
            go.accept(-1);
        }
    }

    /** Built once for a look, a language and a size. After that only what changed is told anew. */
    private void draw() {
        if (frame.getWidth() == 0) return;
        u = frame.getWidth() / 1920f;
        look = look();
        String now = look.key() + own.on("sharp", false) + tongue() + frame.getWidth();
        if (!now.equals(dressed)) {
            dressed = now;
            drawn = seen();
            int row = on == null ? -1 : rows.indexOf(on), of = rows.size(), at = on == null ? 0 : on.at, app = belt == null ? 0 : belt.now();
            String open = layers.isEmpty() ? "" : layers.peek().kind;
            int held = layers.isEmpty() ? -1 : layers.peek().tiles.indexOf(getCurrentFocus());
            settle(false);
            mind.stays = "mind".equals(open);
            shutAll();
            rows.clear();
            cards.clear();
            frame.removeAllViews();
            frame.setBackgroundColor(look.night);
            frame.setLayoutDirection(rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
            stage = new FrameLayout(this);
            stage.setClipChildren(false);
            // The page goes on under the edge of the screen, so it is as tall as what is on it.
            stage.setBackground(look.ground(getResources(), rtl(), 1900));
            frame.addView(stage, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, Math.round(1900 * u), Gravity.TOP | Gravity.LEFT));
            hero = new Hero(this, look, u, rtl());
            put(stage, hero, 0, 0, 1920, 880);
            if (film >= films.length()) film = 0;
            hero.deck(films.length(), film, i -> pictures.get(poster(films.optJSONObject(i))));
            bar();
            words();
            float y = 616;
            if (films.length() > 0 && own.on("row-begun", true)) shelf(y);
            belt(app);
            y = 1096;
            if (games.length() > 0 && own.on("row-games", true)) y = games(y);
            if (own.on("row-inputs", true)) plugs(y);
            note = text(plain, 28, look.text);
            note.setGravity(Gravity.CENTER);
            note.setAlpha(0);
            GradientDrawable pill = new GradientDrawable();
            pill.setColor(look.field);
            pill.setCornerRadius(40 * u);
            note.setBackground(pill);
            note.setPadding(Math.round(40 * u), Math.round(20 * u), Math.round(40 * u), Math.round(20 * u));
            FrameLayout.LayoutParams low = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
            low.topMargin = Math.round(60 * u);
            note.setElevation(60 * u);
            frame.addView(note, low);
            ring = new Ring(this, u, look.accent, own.on("motion", true), this::lit);
            ring.setElevation(58 * u);
            frame.addView(ring, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            if (first) {
                // The page comes up once, when the television is turned on.
                first = false;
                int n = 0;
                for (Row r : rows) for (View v : r == beltRow ? List.<View>of(belt) : r.box == null ? r.things : List.<View>of(r.box)) {
                    v.setAlpha(0);
                    v.setTranslationY(26 * u);
                    v.animate().alpha(1).translationY(0).setDuration(560).setStartDelay(Math.min(420, 60 + 40 * n++)).setInterpolator(Tile.EASE).start();
                }
            }
            Row to = row > 0 && row < rows.size() && of == rows.size() ? rows.get(row) : keys;
            to.at = Math.min(at, to.things.size() - 1);
            climb(to);
            slide(to);
            to.things.get(to.at).requestFocus();
            if ("apps".equals(open)) every(0);
            else if ("control".equals(open)) control.again();
            else if ("mind".equals(open)) mind.again();
            else if ("panel".equals(open)) {
                panel();
                if (held > 0 && held < layers.peek().tiles.size()) layers.peek().tiles.get(held).requestFocus();
            }
            mind.stays = false;
            if (!ask) offer();
        }
        tell();
        about();
        run();
    }

    /** What the line of gold goes round. Keys are filled when they are lit and need none. */
    private View lit() {
        View v = getCurrentFocus();
        if (flies != null) return null;
        if (v == belt && belt != null) return belt.middle().inside();
        return v instanceof Tile && !((Tile) v).keyed() ? ((Tile) v).inside() : null;
    }

    /** The three pages, and at the other end what is asked for, the state of the network, and the hour. */
    private void bar() {
        bar = new Row();
        String[] names = {"home", "apps", "studio"};
        ImageView logo = new ImageView(this);
        logo.setImageDrawable(crisp(R.drawable.logo, 298, 70, 1));
        put(stage, logo, EDGE, 43, 298, 70);
        Runnable[] does = {this::toTop, () -> every(0), () -> studio(null)};
        float x = EDGE + 298 + 40;
        for (int i = 0; i < 3; i++) {
            String n = say(names[i]);
            float w = wide(n, bold, 28) + 56;
            Tile t = new Tile(this, n, true, u, 28, bold, does[i]).bare();
            t.lay(u, w, 66);
            t.here(i == 0);
            t.dress(look, u);
            put(stage, t, x, 46, w, 66);
            bar.things.add(t);
            x += w + 6;
        }
        clock = text(bold, 40, look.text);
        clock.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        clock.setPadding(0, 0, 0, 0);
        clock.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_END);
        put(stage, clock, 1920 - EDGE - 300, 34, 300, 50);
        day = text(plain, 23, look.text);
        day.setAlpha(0.84f);
        day.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_END);
        put(stage, day, 1920 - EDGE - 300, 84, 300, 32);
        List<Tile> t = new ArrayList<>();
        t.add(mark("find", R.drawable.find, () -> studio("{\"find\":true}")));
        if (own.on("mind-bar", true)) {
            Tile m = new Tile(this, "", true, u, 28, bold, () -> mind.open("", "", 0)).bare();
            m.setContentDescription(say("mind"));
            m.lay(u, 66, 66);
            Orb lens = new Orb(this, own.on("motion", true), false);
            lens.dye(look.accent, look.two, look.pale());
            m.hold(lens, Math.round(66 * u), Math.round(66 * u));
            t.add(m);
        }
        t.add(mark("panel", R.drawable.sliders, this::panel));
        waved = "";
        t.add(net = mark("net", R.drawable.net, () -> control.open(4)));
        x = 1920 - EDGE - 300 - 14 - t.size() * 74;
        for (Tile one : t) {
            one.dress(look, u);
            put(stage, one, x, 46, 66, 66);
            bar.things.add(one);
            x += 74;
        }
        rows.add(bar);
    }

    private Tile mark(String name, int sign, Runnable go) {
        Tile t = new Tile(this, "", true, u, 28, bold, go).bare();
        t.setContentDescription(say(name));
        t.lay(u, 66, 66);
        t.mark(sign(sign), u, 38);
        return t;
    }

    /** What the display is about, and its two keys. The words stand on the keys, so that few of them leave no hole. */
    private void words() {
        about = new FrameLayout(this);
        put(stage, about, 0, 0, 1920, 610);
        android.widget.LinearLayout in = new android.widget.LinearLayout(this);
        in.setOrientation(android.widget.LinearLayout.VERTICAL);
        in.setGravity(Gravity.BOTTOM);
        put(about, in, EDGE, 126, 860, 334);
        title = text(bold, 66, look.text);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setLineSpacing(0, 1.05f);
        below(in, title, 0, -2);
        facts = new android.widget.LinearLayout(this);
        below(in, facts, 6, 42);
        plot = text(plain, 26, look.text);
        plot.setMaxLines(2);
        plot.setEllipsize(android.text.TextUtils.TruncateAt.END);
        plot.setLineSpacing(9 * u, 1);
        below(in, plot, 18, -2);
        past = new android.widget.LinearLayout(this);
        past.setGravity(Gravity.CENTER_VERTICAL);
        gone1 = new Tile.Gone(this, 0);
        gone1.ground = look.text & 0xffffff | 0x30000000;
        gone1.colour = look.gold;
        past.addView(gone1, Math.round(360 * u), Math.round(8 * u));
        left = text(plain, 23, look.pale() ? look.text : look.soft);
        left.setPaddingRelative(Math.round(20 * u), 0, 0, Math.round(5 * u));
        past.addView(left);
        below(in, past, 18, 40);
        keys = new Row();
        play = new Tile(this, say("go"), true, u, 28, bold, this::go);
        play.lay(u, 216, 76);
        play.mark(sign(R.drawable.play), u, 34);
        more = new Tile(this, say("more"), true, u, 28, bold, this::details);
        more.lay(u, 244, 76);
        more.mark(sign(R.drawable.info), u, 34);
        play.dress(look, u);
        more.dress(look, u);
        put(stage, play, EDGE, 488, 216, 76);
        put(stage, more, EDGE + 234, 488, 244, 76);
        keys.things.add(play);
        keys.things.add(more);
        rows.add(keys);
    }

    private void below(android.widget.LinearLayout in, View v, float gap, float h) {
        android.widget.LinearLayout.LayoutParams at = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, h < 0 ? android.widget.LinearLayout.LayoutParams.WRAP_CONTENT : Math.round(h * u));
        at.topMargin = Math.round(gap * u);
        in.addView(v, at);
    }

    private TextView head(String name, float y) {
        TextView t = text(bold, 30, look.text);
        t.setText(name);
        put(stage, t, EDGE, y, 1200, 44);
        return t;
    }

    /** What was begun, right under the display. */
    private void shelf(float y) {
        head(say("begun"), y - 8);
        Row r = shelfRow = new Row();
        r.box = new FrameLayout(this);
        r.box.setClipChildren(false);
        r.step = 436;
        r.see = 3;
        for (int i = 0; i < films.length(); i++) {
            JSONObject f = films.optJSONObject(i);
            if (f == null) continue;
            int mine = i;
            Tile one = new Tile(this, f.optString("t"), false, u, 27, bold, () -> {
                film = mine;
                go();
            });
            one.lay(u, 410, 164);
            one.sign = i;
            String from = poster(f), sub = episode(f);
            if (from.matches("https?://.*")) work.execute(() -> {
                Bitmap b = load(from, 160);
                if (b != null) main.post(() -> {
                    if (!isDestroyed()) one.film(b, u, 164);
                });
            });
            long d = f.optLong("d"), at = f.optLong("at");
            one.story(f.optString("t"), !sub.isEmpty() ? sub : at > 30 && d > at ? say("left", Math.max(1, (d - at) / 60)) : say("next-ep"), d > 0 ? at / (float) d : 0, bold, plain, u, 410, 164);
            one.dress(look, u);
            put(r.box, one, EDGE + r.things.size() * r.step, 0, 410, 164);
            r.things.add(one);
        }
        put(stage, r.box, 0, y + 58, 1920, 164);
        rows.add(r);
    }

    /** The upright picture of a film, or the wide one when it has no other. */
    private static String poster(JSONObject f) {
        return f == null ? "" : f.optString("l").isEmpty() ? f.optString("w") : f.optString("l");
    }

    private String episode(JSONObject f) {
        String sub = f.optString("sub");
        return sub.matches("\\d+×\\d+") ? say("episode", (Object[]) sub.split("×")) : "";
    }

    private Tile hung(App a) {
        Tile[] t = new Tile[1];
        t[0] = new Tile(this, a.name, false, u, 30, bold, () -> launch(t[0], a));
        dress(t[0], a);
        return t[0];
    }

    /** The banner of an app fills its tile. Others have their sign and their name on a ground of their own colour. */
    private void dress(Tile t, App a) {
        if (a.missing) t.app(a.sign, new int[]{0xffd9580f, 0xffb23c08}, true, u);
        else if (a.banner) t.picture(a.sign);
        else {
            int c = Hero.tint(a.sign);
            t.app(a.sign, new int[]{Look.mix(c, 0xff0e0e12, 0.5f), Look.mix(c, 0xff0e0e12, 0.78f)}, false, u);
        }
    }

    private final Map<String, Bitmap> crispOnes = new HashMap<>();

    /** A sign drawn once, dot for dot, at the largest size at which it is shown. A drawing that Android keeps small and then enlarges shows its dots. */
    /** The logo is drawn in gold and cream. Here the gold becomes the colour that is worn, and the cream that of the words. */
    private static void dye(Bitmap b, int gold, int cream) {
        int w = b.getWidth(), h = b.getHeight();
        int[] dots = new int[w * h];
        b.getPixels(dots, 0, w, 0, 0, w, h);
        for (int i = 0; i < dots.length; i++) {
            int d = dots[i], a = d >>> 24, red = d >> 16 & 255;
            if (a == 0) continue;
            float words = red == 0 ? 0 : Math.max(0, Math.min(1, ((d & 255) / (float) red - 0.52f) / 0.24f));
            dots[i] = a << 24 | Look.mix(gold, cream, words) & 0xffffff;
        }
        b.setPixels(dots, 0, w, 0, 0, w, h);
    }

    Drawable crisp(int id, float w, float h, float most) {
        int pw = Math.round(w * u * most), ph = Math.round(h * u * most);
        Bitmap b = crispOnes.computeIfAbsent(id + " " + pw + (id == R.drawable.logo ? look.key() : id == R.drawable.logo_tile ? look.tone : ""), x -> {
            Drawable d = getDrawable(id);
            Bitmap large = Bitmap.createBitmap(pw * 2, ph * 2, Bitmap.Config.ARGB_8888);
            float k = Math.min(large.getWidth() / (float) d.getIntrinsicWidth(), large.getHeight() / (float) d.getIntrinsicHeight());
            int dw = Math.round(d.getIntrinsicWidth() * k), dh = Math.round(d.getIntrinsicHeight() * k), dx = (large.getWidth() - dw) / 2, dy = (large.getHeight() - dh) / 2;
            d.setBounds(dx, dy, dx + dw, dy + dh);
            d.draw(new android.graphics.Canvas(large));
            if (id == R.drawable.logo) dye(large, look.accent, look.text);
            if (id == R.drawable.logo_tile) dye(large, Look.of("night", look.tone).accent, 0xfffdf7ea);
            return Bitmap.createScaledBitmap(large, pw, ph, true);
        });
        android.graphics.drawable.BitmapDrawable out = new android.graphics.drawable.BitmapDrawable(getResources(), b);
        out.setFilterBitmap(true);
        out.setTargetDensity(b.getDensity());
        return out;
    }

    private void belt(int at) {
        belt = new Belt(this, u, rtl());
        List<Tile> t = new ArrayList<>();
        int count = all.size() + 1;
        for (int c = Belt.times(count); c > 0; c--) {
            Tile[] mine = new Tile[1];
            mine[0] = new Tile(this, "Infinity Studio", false, u, 30, bold, () -> {
                fly(mine[0], null);
                studio(null);
            });
            mine[0].own(crisp(R.drawable.logo_tile, Belt.width(), Belt.height(), 1.08f), u);
            t.add(mine[0]);
            for (App a : all) t.add(hung(a));
        }
        belt.fill(t, count, look, at < count ? at : 0);
        belt.lit = this::about;
        belt.open = () -> belt.middle().go.run();
        put(stage, belt, 0, 902, 1920, Belt.height());
        beltRow = new Row();
        beltRow.things.add(belt);
        rows.add(beltRow);
    }

    private App middle() {
        int n = belt.now();
        return n == 0 || n > all.size() ? null : all.get(n - 1);
    }

    private float games(float y) {
        head(say("games"), y);
        Row r = gameRow = new Row();
        r.box = new FrameLayout(this);
        r.box.setClipChildren(false);
        r.step = Match.W + 26;
        r.see = 3;
        r.up = 430;
        for (int i = 0; i < games.length(); i++) {
            JSONObject g = games.optJSONObject(i);
            Match m = new Match(this, look, g, u, rtl(), bold, plain, this::say, this::hour);
            String id = g.optString("id");
            Tile t = new Tile(this, "", false, u, 28, bold, () -> {
                try {
                    studio(new JSONObject().put("match", id).toString());
                } catch (JSONException impossible) {
                    studio(null);
                }
            });
            t.lay(u, Match.W, Match.H);
            t.hold(m, Math.round(Match.W * u), Math.round(Match.H * u));
            t.setContentDescription(m.spoken());
            t.dress(look, u);
            put(r.box, t, EDGE + i * r.step, 0, Match.W, Match.H);
            r.things.add(t);
            cards.add(m);
            for (int k = 0; k < 2; k++) {
                JSONObject side = g.optJSONObject(k == 0 ? "h" : "a");
                String from = side == null ? "" : side.optString("l");
                int which = k;
                if (from.startsWith("https://")) work.execute(() -> {
                    Bitmap b = load(from, 160);
                    if (b != null) main.post(() -> m.crest(which, b));
                });
            }
        }
        put(stage, r.box, 0, y + 66, 1920, Match.H);
        rows.add(r);
        return y + 62 + Match.H + 56;
    }

    /** The hour of a match. One that is not today has a plus before it. */
    String hour(long at) {
        Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
        a.setTimeInMillis(at);
        return (a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR) ? "" : "+") + time(new Date(at), true);
    }

    private void plugs(float y) {
        List<TvInputInfo> have = inputs();
        if (have.isEmpty()) return;
        head(say("inputs"), y);
        Row r = new Row();
        r.box = new FrameLayout(this);
        r.box.setClipChildren(false);
        r.step = 432;
        r.see = 4;
        r.up = Math.max(0, y + 62 + 100 - 900);
        for (TvInputInfo one : have) {
            Tile t = new Tile(this, label(one), true, u, 28, bold, () -> plug(one));
            t.lay(u, 408, 100);
            t.mark(sign(R.drawable.plug), u, 38);
            t.dress(look, u);
            put(r.box, t, EDGE + r.things.size() * r.step, 0, 408, 100);
            r.things.add(t);
        }
        put(stage, r.box, 0, y + 62, 1920, 100);
        rows.add(r);
    }

    private void climb(Row to) {
        boolean moved = on != to;
        on = to;
        stage.animate().translationY(-(to == null ? 0 : to.up) * u).setDuration(440).setInterpolator(Tile.EASE).start();
        // The posters stay behind a little and leave the page to what is below them.
        hero.animate().translationY(to == null ? 0 : to.up * 0.4f * u).alpha(to == null || to.up == 0 ? 1 : 0).setDuration(300).start();
        for (View v : new View[]{about, play, more}) v.animate().alpha(to == null || to.up == 0 ? 1 : 0).setDuration(260).start();
        if (moved) run();
    }

    private void slide(Row in) {
        if (in.box == null) return;
        float by = Math.max(0, in.at - in.see + 1) * in.step * u;
        in.box.animate().translationX(rtl() ? by : -by).setDuration(400).setInterpolator(Tile.EASE).start();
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

    String time(Date at, boolean half) {
        String how = own.text("clock", "");
        boolean whole = how.isEmpty() ? DateFormat.is24HourFormat(this) : "24".equals(how);
        return new SimpleDateFormat(whole ? "H:mm" : half ? "h:mm a" : "h:mm", Locale.forLanguageTag(rtl() ? "ar-EG-u-nu-latn" : tongue())).format(at);
    }

    void tell() {
        if (clock == null) return;
        Date now = new Date();
        clock.setText(time(now, false));
        day.setText(new SimpleDateFormat("EEEE d MMMM", Locale.forLanguageTag(rtl() ? "ar-EG-u-nu-latn" : tongue())).format(now));
        String way = way();
        int waves = "wifi".equals(way) ? waves() : 3;
        // The strength is told every few seconds. Only another picture is drawn anew.
        if (waved.equals(way + waves)) return;
        waved = way + waves;
        net.mark(new Signal(way, waves), u, 40);
        net.dress(look, u);
        net.setContentDescription(say("net") + ", " + say(way));
    }

    private String waved = "";

    /** How many of the three waves of the Wi-Fi are full now. */
    private int waves() {
        ConnectivityManager c = getSystemService(ConnectivityManager.class);
        NetworkCapabilities n = c == null ? null : c.getNetworkCapabilities(c.getActiveNetwork());
        return n == null || Build.VERSION.SDK_INT < 29 ? 3 : Signal.waves(n.getSignalStrength());
    }

    private String told = "";

    /** The display and its words follow what is lit: a film that was begun, or an app of the belt. */
    private void about() {
        if (hero == null) return;
        View lit = getCurrentFocus();
        if (on == shelfRow && lit instanceof Tile && ((Tile) lit).sign instanceof Integer) film = (Integer) ((Tile) lit).sign;
        JSONObject f = films.optJSONObject(film);
        play.say(say(f == null ? "open" : "go"));
        if (f == null) {
            hero.show(room());
            words("", "Infinity Studio", List.of(say("welcome")), say("welcome-said"), 0, "");
            return;
        }
        long d = f.optLong("d"), at = f.optLong("at");
        List<String> of = new ArrayList<>();
        if (f.optDouble("r", 0) > 0) of.add("★ " + String.format(Locale.ROOT, "%.1f", f.optDouble("r")));
        if (!f.optString("y").isEmpty()) of.add(f.optString("y"));
        if (!episode(f).isEmpty()) of.add(episode(f));
        JSONArray g = f.optJSONArray("g");
        for (int i = 0; g != null && i < g.length() && of.size() < 4; i++) of.add(g.optString(i));
        words(f.optString("i") + f.optString("k"), f.optString("t"), of, f.optString("p"), d > 0 ? at / (float) d : 0, at > 30 && d > at ? say("left", Math.max(1, (d - at) / 60)) : say("next-ep"));
        hero.turn(film, own.on("motion", true));
        Hero.Pic had = pictures.get(poster(f));
        if (had != null) hero.show(had);
        // Those that stand behind are fetched too, and the one that may come back.
        int n = films.length();
        for (int k : new int[]{0, 1, 2, n - 1}) {
            if (k >= n) continue;
            String from = poster(films.optJSONObject((film + k) % n));
            if (pictures.containsKey(from) || !from.matches("https?://.*") || !asked.add(from)) continue;
            work.execute(() -> {
                Bitmap done = load(from, 340);
                Hero.Pic pic = done == null ? null : new Hero.Pic(done);
                main.post(() -> {
                    asked.remove(from);
                    if (pic == null || isDestroyed()) return;
                    pictures.put(from, pic);
                    JSONObject now = films.optJSONObject(film);
                    if (from.equals(poster(now))) hero.show(pic);
                    hero.invalidate();
                });
            });
        }
    }

    private void words(String id, String name, List<String> of, String story, float part, String rest) {
        boolean other = !told.equals(id + name);
        told = id + name;
        title.setMaxLines(story.isEmpty() ? 2 : 1);
        title.setText(name);
        facts.removeAllViews();
        for (String s : of) {
            TextView t = text(plain, 22, look.text);
            t.setText(s);
            t.setSingleLine(true);
            t.setGravity(Gravity.CENTER);
            t.setPadding(Math.round(18 * u), 0, Math.round(18 * u), 0);
            GradientDrawable pill = new GradientDrawable();
            pill.setColor(look.text & 0xffffff | 0x1a000000);
            pill.setCornerRadius(21 * u);
            t.setBackground(pill);
            android.widget.LinearLayout.LayoutParams at = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, Math.round(42 * u));
            at.setMarginEnd(Math.round(12 * u));
            facts.addView(t, at);
        }
        facts.setVisibility(of.isEmpty() ? View.GONE : View.VISIBLE);
        plot.setText(story);
        plot.setVisibility(story.isEmpty() ? View.GONE : View.VISIBLE);
        left.setText(rest);
        gone1.part(part);
        past.setVisibility(rest.isEmpty() ? View.GONE : View.VISIBLE);
        if (!other || !own.on("motion", true)) return;
        View[] all = {title, facts, plot, past};
        for (int i = 0; i < all.length; i++) {
            all[i].setAlpha(0);
            all[i].setTranslationX((rtl() ? 30 : -30) * u);
            all[i].animate().alpha(1).translationX(0).setStartDelay(35L * i).setDuration(360).setInterpolator(Tile.EASE).start();
        }
    }

    private Hero.Pic room() {
        if (room == null || !roomed.equals(look.room)) {
            Bitmap b = asset(look.room + ".webp");
            if (b != null) room = new Hero.Pic(b, false);
            roomed = look.room;
        }
        return room;
    }

    private static final int ROLL = 9000;
    /** While nobody touches the remote, the display goes from one film to the next. */
    private final Runnable roll = new Runnable() {
        @Override
        public void run() {
            main.removeCallbacks(this);
            main.postDelayed(this, ROLL);
            if (on != keys || films.length() < 2 || !layers.isEmpty() || !own.on("motion", true) || SystemClock.uptimeMillis() - touched < ROLL - 200) return;
            film = (film + 1) % films.length();
            about();
        }
    };
    private long touched;

    long idle() {
        return SystemClock.uptimeMillis() - touched;
    }

    /* ---- the matches that are on ---- */

    /** The open page of scores of ESPN is read while a match is on and somebody looks. */
    private final Runnable scores = new Runnable() {
        @Override
        public void run() {
            main.removeCallbacks(this);
            main.postDelayed(this, 45000);
            long now = System.currentTimeMillis();
            Set<String> from = new HashSet<>();
            for (Match m : cards) {
                String league = m.it.optString("from"), s = m.it.optString("s");
                boolean due = "live".equals(s) || "soon".equals(s) && m.it.optLong("at") < now + 60000 && m.it.optLong("at") > now - 4 * 3600000L;
                if (due && league.matches("[a-z0-9./_-]+") && from.size() < 4) from.add(league);
            }
            for (String league : from) work.execute(() -> score(league));
        }
    };

    private static String bare(String name) {
        return java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFD).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]|\\b(fc|cf|sc|afc)\\b", "");
    }

    private void score(String league) {
        byte[] got = fetch("https://site.api.espn.com/apis/site/v2/sports/" + league + "/scoreboard");
        if (got == null) return;
        Map<String, JSONObject> now = new HashMap<>();
        try {
            JSONArray events = new JSONObject(new String(got, java.nio.charset.StandardCharsets.UTF_8)).getJSONArray("events");
            for (int i = 0; i < events.length(); i++) {
                JSONObject e = events.getJSONObject(i), c = e.getJSONArray("competitions").getJSONObject(0), state = c.optJSONObject("status") == null ? e.getJSONObject("status") : c.getJSONObject("status");
                JSONArray pair = c.getJSONArray("competitors");
                if (pair.length() != 2) continue;
                String how = state.getJSONObject("type").optString("state");
                JSONObject one = new JSONObject().put("s", "in".equals(how) ? "live" : "post".equals(how) ? "over" : "soon");
                java.util.regex.Matcher minute = java.util.regex.Pattern.compile("\\d+").matcher(state.optString("displayClock"));
                one.put("m", minute.find() ? Integer.parseInt(minute.group()) : 0);
                int home = "away".equals(pair.getJSONObject(0).optString("homeAway")) ? 1 : 0;
                one.put("p", new JSONArray().put(pair.getJSONObject(home).optInt("score")).put(pair.getJSONObject(1 - home).optInt("score")));
                now.put("es" + e.optString("id"), one);
                JSONObject a = pair.getJSONObject(home).optJSONObject("team"), b = pair.getJSONObject(1 - home).optJSONObject("team");
                if (a != null && b != null) now.put(bare(a.optString("displayName")) + "-" + bare(b.optString("displayName")), one);
            }
        } catch (JSONException broken) {
            return;
        }
        main.post(() -> {
            if (isDestroyed()) return;
            for (Match m : cards) {
                if (!league.equals(m.it.optString("from"))) continue;
                JSONObject h = m.it.optJSONObject("h"), a = m.it.optJSONObject("a");
                JSONObject one = now.get(m.it.optString("id"));
                if (one == null && h != null && a != null) one = now.get(bare(h.optString("e")) + "-" + bare(a.optString("e")));
                if (one == null || "soon".equals(one.optString("s"))) continue;
                try {
                    m.tell(new JSONObject(m.it.toString()).put("s", one.get("s")).put("m", one.get("m")).put("p", one.get("p")));
                } catch (JSONException impossible) {
                    // It keeps what it had.
                }
            }
        });
    }

    static byte[] fetch(String from) {
        HttpURLConnection line = null;
        try {
            line = (HttpURLConnection) new URL(from).openConnection();
            line.setConnectTimeout(8000);
            line.setReadTimeout(12000);
            if (line.getResponseCode() != 200) return null;
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            try (InputStream in = line.getInputStream()) {
                for (int n; all.size() < 12 << 20 && (n = in.read(part)) > 0; ) all.write(part, 0, n);
            }
            return all.toByteArray();
        } catch (IOException | RuntimeException none) {
            return null;
        } finally {
            if (line != null) line.disconnect();
        }
    }

    /** A picture from the server of the subscription, no wider in memory than it will be seen. */
    private static Bitmap load(String from, int wide) {
        byte[] got = fetch(from);
        if (got == null) return null;
        try {
            BitmapFactory.Options how = new BitmapFactory.Options();
            how.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(got, 0, got.length, how);
            how.inSampleSize = 1;
            while (how.outWidth / (how.inSampleSize * 2) >= wide) how.inSampleSize *= 2;
            how.inJustDecodeBounds = false;
            return BitmapFactory.decodeByteArray(got, 0, got.length, how);
        } catch (RuntimeException none) {
            return null;
        }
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
        int digit = it.getKeyCode() >= KeyEvent.KEYCODE_0 && it.getKeyCode() <= KeyEvent.KEYCODE_9 ? it.getKeyCode() - KeyEvent.KEYCODE_0 : it.getKeyCode() >= KeyEvent.KEYCODE_NUMPAD_0 && it.getKeyCode() <= KeyEvent.KEYCODE_NUMPAD_9 ? it.getKeyCode() - KeyEvent.KEYCODE_NUMPAD_0 : -1;
        if (getCurrentFocus() instanceof android.widget.EditText && !"back".equals(k) && !"up".equals(k) && !"down".equals(k)) return super.dispatchKeyEvent(it);
        if (digit >= 0 && !layers.isEmpty() && "pad".equals(layers.peek().kind)) {
            if (it.getAction() == KeyEvent.ACTION_DOWN && it.getRepeatCount() == 0) control.digit(digit);
            return true;
        }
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
        if (k.equals("left") || k.equals("right")) {
            if (it.getAction() != KeyEvent.ACTION_DOWN) ease();
            else if (it.getRepeatCount() > 0 && belt != null && layers.isEmpty() && moving < 0 && getCurrentFocus() == belt) {
                if (!belt.held() && hero != null) hero.run(false);
                touched = SystemClock.uptimeMillis();
                belt.hold(k.equals("right") != rtl() ? 1 : -1);
                return true;
            }
        }
        if (it.getAction() == KeyEvent.ACTION_DOWN && (it.getRepeatCount() == 0 || !k.matches("ok|back|menu") && it.getRepeatCount() % 2 == 0)) press(k);
        return true;
    }

    /** The arrow was let go. While it was held the display stood still, so that the belt has all of the graphics processor. */
    private void ease() {
        if (belt == null || !belt.held()) return;
        belt.free();
        run();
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
        // An app that is on its way is waited for.
        if (play == null || flies != null) return;
        touched = SystemClock.uptimeMillis();
        View was = getCurrentFocus();
        int at = belt.now();
        act(k);
        View now = getCurrentFocus();
        if (!own.on("ticks", true)) return;
        if ("ok".equals(k)) tones.pick();
        else if (now != was || belt.now() != at) tones.move();
    }

    private void act(String k) {
        View lit = getCurrentFocus();
        int plain = "left".equals(k) ? -1 : "right".equals(k) ? 1 : 0, way = rtl() ? -plain : plain;
        if (moving >= 0) {
            if (way != 0) shift(way);
            else if (k.matches("ok|back|down|up")) settle(true);
            return;
        }
        if (!layers.isEmpty()) {
            over(k, lit, plain, way);
            return;
        }
        if ("back".equals(k)) {
            toTop();
            return;
        }
        if ("ok".equals(k)) {
            if (lit == belt) {
                belt.middle().press();
                belt.open.run();
            } else if (lit instanceof Tile) {
                ((Tile) lit).press();
                ((Tile) lit).go.run();
            } else play.requestFocus();
            return;
        }
        if ("hold".equals(k) || "menu".equals(k)) {
            if (lit == belt && middle() != null && !middle().missing) options(middle());
            else if ("menu".equals(k)) panel();
            return;
        }
        Row in = null;
        for (Row r : rows) if (r.things.contains(lit)) in = r;
        if (in == null) {
            toTop();
            return;
        }
        if (in == beltRow && way != 0) {
            belt.turn(way);
            return;
        }
        in.at = in.things.indexOf(lit);
        if (way != 0) {
            int to = in.at + way;
            if (to < 0 || to >= in.things.size()) {
                if (lit instanceof Tile) ((Tile) lit).bump(plain, 0);
                return;
            }
            in.at = to;
            slide(in);
            in.things.get(to).requestFocus();
        } else {
            int to = rows.indexOf(in) + ("down".equals(k) ? 1 : -1);
            if (to < 0 || to >= rows.size()) {
                if (lit instanceof Tile) ((Tile) lit).bump(0, to < 0 ? -1 : 1);
                return;
            }
            Row next = rows.get(to);
            // Into the bar and to the keys of the display one always comes at the beginning.
            if (next == bar || next == keys) next.at = 0;
            climb(next);
            slide(next);
            next.things.get(next.at).requestFocus();
        }
        about();
    }

    /** The keys while something lies over the page. */
    private void over(String k, View lit, int plain, int way) {
        Layer l = layers.peek();
        Tile t = lit instanceof Tile && l.tiles.contains(lit) ? (Tile) lit : null;
        if ("back".equals(k)) {
            if (fresh.held()) return;
            if (mind.types()) mind.done();
            else if ("control".equals(l.kind) && t != null && !"cat".equals(t.getTag())) control.cat().requestFocus();
            else close();
            return;
        }
        if (t == null) {
            if (!l.tiles.isEmpty()) l.tiles.get(0).requestFocus();
            return;
        }
        if ("ok".equals(k)) {
            t.press();
            t.go.run();
        } else if ("hold".equals(k)) {
            if (t.hold != null) t.hold.run();
        } else if ("menu".equals(k)) {
            if (t.hold != null) t.hold.run();
        } else if (plain != 0 && t.turn != null) t.turn.accept(plain);
        else {
            Tile to = seek(l, t, plain, "down".equals(k) ? 1 : "up".equals(k) ? -1 : 0);
            if (to == null && "control".equals(l.kind) && way != 0) {
                boolean cat = "cat".equals(t.getTag());
                if (cat && way > 0) to = control.option();
                else if (!cat && way < 0) to = control.cat();
            }
            if (to == null && "write".equals(l.kind) && "up".equals(k)) {
                for (int i = 0; i < l.inside.getChildCount(); i++) if (l.inside.getChildAt(i) instanceof android.widget.EditText) l.inside.getChildAt(i).requestFocus();
            } else if (to != null) to.requestFocus();
            else t.bump(plain, plain != 0 ? 0 : "up".equals(k) ? -1 : 1);
        }
    }

    /** The nearest one in that direction. */
    private Tile seek(Layer l, Tile from, int dx, int dy) {
        FrameLayout.LayoutParams a = (FrameLayout.LayoutParams) from.getLayoutParams();
        float x = a.leftMargin + a.width / 2f, y = a.topMargin + a.height / 2f, least = Float.MAX_VALUE;
        Tile best = null;
        for (Tile t : l.tiles) {
            if (t == from || !java.util.Objects.equals(t.getTag(), from.getTag())) continue;
            FrameLayout.LayoutParams b = (FrameLayout.LayoutParams) t.getLayoutParams();
            float bx = b.leftMargin + b.width / 2f - x, by = b.topMargin + b.height / 2f - y, far;
            if (dx != 0) {
                if (bx * dx < 4 || Math.abs(by) > (a.height + b.height) / 2f - 2) continue;
                far = Math.abs(bx) + 3 * Math.abs(by);
            } else {
                if (by * dy < 4) continue;
                far = 3 * Math.abs(by) + Math.abs(bx);
            }
            if (far < least) {
                least = far;
                best = t;
            }
        }
        return best;
    }

    /* ---- one app: its place, and whether it is seen here ---- */

    void options(App a) {
        List<Tile> t = new ArrayList<>();
        t.add(line(say("open"), R.drawable.play, "", () -> open(a.id)));
        if (all.contains(a)) t.add(line(say("move"), R.drawable.move, "", () -> take(a)));
        if (all.indexOf(a) > 0) t.add(line(say("front"), R.drawable.star, "", () -> {
            all.remove(a);
            all.add(0, a);
            ordered();
        }));
        t.add(line(say("hide"), R.drawable.eye, "", () -> {
            hide(a);
        }));
        if (own.hasPin()) t.add(line(say(own.locked(a.id) ? "lock-no" : "lock-it"), R.drawable.lock, "", () -> {
            if (own.locked(a.id)) control.guard(() -> {
                own.lock(a.id, false);
                pass();
            });
            else {
                own.lock(a.id, true);
                pass();
            }
        }));
        t.add(line(say("info"), R.drawable.info, "", () -> about(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, a.id)));
        boolean added = false;
        try {
            added = (getPackageManager().getApplicationInfo(a.id, 0).flags & ApplicationInfo.FLAG_SYSTEM) == 0;
        } catch (PackageManager.NameNotFoundException gone) {
            // It was taken away meanwhile.
        }
        if (added) t.add(line(say("remove"), R.drawable.trash, "", () -> about(Intent.ACTION_DELETE, a.id)));
        side("options", a.name, t);
    }

    void about(String what, String app) {
        try {
            startActivity(new Intent(what, Uri.parse("package:" + app)));
        } catch (RuntimeException none) {
            note(say("refused"));
        }
    }

    void hide(App a) {
        hidden.put(a.id);
        keep("hidden", hidden);
    }

    void unhide(App a) {
        JSONArray left = new JSONArray();
        for (int i = 0; i < hidden.length(); i++) if (!a.id.equals(hidden.optString(i))) left.put(hidden.optString(i));
        hidden = left;
        keep("hidden", left);
    }

    /** To the place that the person counts from one. */
    void place(App a, int n) {
        all.remove(a);
        all.add(Math.max(0, Math.min(all.size(), n - 1)), a);
        ordered();
    }

    private void ordered() {
        JSONArray list = new JSONArray();
        for (App a : all) list.put(a.id);
        order = list;
        keep("order", list);
    }

    /** The app is in the hand: the arrows carry it along the belt. */
    private void take(App a) {
        int to = all.indexOf(a) + 1;
        if (to <= 0) return;
        shutAll();
        climb(beltRow);
        belt.requestFocus();
        belt.turn(to - belt.now());
        moving = to;
        belt.lift(true);
        note(say("moving"));
    }

    private void shift(int way) {
        int to = moving + way;
        if (to < 1 || to > all.size()) return;
        java.util.Collections.swap(all, moving - 1, to - 1);
        belt.carry(way);
        moving = to;
    }

    /** Lets go of the app. */
    private void settle(boolean save) {
        if (moving < 0) return;
        belt.lift(false);
        moving = -1;
        if (!save) return;
        ordered();
        drawn = seen();
    }

    /* ---- where the keys lead ---- */

    private void go() {
        film(false);
    }

    private void details() {
        film(true);
    }

    private void film(boolean about) {
        JSONObject f = films.optJSONObject(film);
        if (f == null) {
            studio(null);
            return;
        }
        try {
            JSONObject x = new JSONObject().put("i", f.optString("i")).put("k", f.optString("k")).put("acc", f.optString("acc"));
            studio((about ? x.put("about", true) : x).toString());
        } catch (JSONException impossible) {
            studio(null);
        }
    }

    Safe safe() {
        return mind.safe;
    }

    /** Where the key of the assistant is given. */
    void keys() {
        if (own.on("lock-set", false) && own.hasPin()) control.guard(control::keys);
        else control.keys();
    }

    JSONArray films() {
        return films;
    }

    JSONArray games() {
        return games;
    }

    /** One of those that were begun, where it stopped. */
    void resume(int which) {
        film = which;
        go();
    }

    boolean has(String app) {
        try {
            getPackageManager().getPackageInfo(app, 0);
            return true;
        } catch (PackageManager.NameNotFoundException none) {
            return false;
        }
    }

    void go(Intent it) {
        try {
            startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException refused) {
            note(say("refused"));
        }
    }

    /** Done beside the main line. What it gives back is done on that. */
    void work(java.util.function.Supplier<Runnable> what) {
        work.execute(() -> {
            Runnable then = what.get();
            main.post(() -> {
                if (!isDestroyed()) then.run();
            });
        });
    }

    /** The key that the person has given Infinity Studio, when they want it used here too. Only an app with the same signature is given it. */
    void studioKey(java.util.function.Consumer<String> then) {
        work(() -> {
            String key = "";
            try (Cursor c = getContentResolver().query(Uri.parse("content://" + STUDIO + ".shelf/key"), null, null, null, null)) {
                if (c != null && c.moveToFirst()) key = c.getString(0);
            } catch (RuntimeException none) {
                // It is not there, or is older.
            }
            String got = key;
            return () -> then.accept(got);
        });
    }

    /** One line that the person types. `secret` is not shown while it is typed. */
    void write(String name, String had, boolean secret, java.util.function.Consumer<String> then) {
        Layer l = sheet("write", name, 0);
        android.widget.EditText field = new android.widget.EditText(this);
        field.setTypeface(plain);
        field.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 30 * u);
        field.setTextColor(look.text);
        field.setSingleLine(true);
        field.setInputType(secret ? android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD : android.text.InputType.TYPE_CLASS_TEXT);
        field.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE | android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        field.setPadding(Math.round(32 * u), 0, Math.round(32 * u), 0);
        field.setText(had);
        GradientDrawable board = new GradientDrawable();
        board.setColor(look.field);
        board.setCornerRadius(24 * u);
        board.setStroke(Math.round(3 * u), look.gold);
        field.setBackground(board);
        Runnable save = () -> {
            android.view.inputmethod.InputMethodManager keys = getSystemService(android.view.inputmethod.InputMethodManager.class);
            if (keys != null) keys.hideSoftInputFromWindow(field.getWindowToken(), 0);
            String words = field.getText().toString().trim();
            close();
            then.accept(words);
        };
        field.setOnEditorActionListener((v, how, key) -> {
            if (key == null || key.getAction() == KeyEvent.ACTION_DOWN) save.run();
            return true;
        });
        put(l.inside, field, EDGE, 190, 1300, 90);
        Tile yes = stay(say("save"), R.drawable.tick, "", 420, save), no = stay(say("later"), R.drawable.clock, "", 420, this::close);
        for (Tile t : new Tile[]{yes, no}) {
            t.dress(look, u);
            put(l.inside, t, t == yes ? EDGE : EDGE + 444, 312, 420, 80);
            l.tiles.add(t);
        }
        show(l, null, 0);
        field.requestFocus();
        main.postDelayed(() -> {
            android.view.inputmethod.InputMethodManager keys = getSystemService(android.view.inputmethod.InputMethodManager.class);
            if (keys != null && field.isAttachedToWindow()) keys.showSoftInput(field, 0);
        }, 160);
    }

    void studio(String go) {
        Intent it = new Intent(Intent.ACTION_MAIN).setClassName(STUDIO, STUDIO + ".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (go != null) it.putExtra("go", go);
        soon(() -> {
            try {
                startActivity(it);
            } catch (RuntimeException none) {
                land();
                note(say("missing"));
            }
        });
    }

    void open(String name) {
        if (name == null) return;
        if (own.locked(name)) control.guard(() -> start(name));
        else start(name);
    }

    private void start(String name) {
        PackageManager has = getPackageManager();
        Intent it = has.getLeanbackLaunchIntentForPackage(name);
        if (it == null) it = has.getLaunchIntentForPackage(name);
        if (it == null && LOADER.equals(name)) {
            loader();
            return;
        }
        Intent to = it;
        soon(() -> {
            try {
                if (to == null) throw new android.content.ActivityNotFoundException();
                startActivity(to.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (RuntimeException none) {
                land();
                note(say("refused"));
            }
        });
    }

    private void launch(Tile from, App a) {
        if (!a.missing && !own.locked(a.id)) fly(from, a);
        open(a.id);
    }

    private static final int FLIGHT = 300;

    /** The tile grows until it is the whole screen, and the app opens behind it. */
    private void fly(Tile from, App a) {
        if (flies != null || !own.on("motion", true) || !from.isAttachedToWindow()) return;
        View face = from.inside();
        int[] at = new int[2];
        face.getLocationInWindow(at);
        float grown = from.getScaleX(), w = face.getWidth() * grown, h = face.getHeight() * grown;
        android.graphics.RectF one = new android.graphics.RectF(at[0], at[1], at[0] + w, at[1] + h), box = new android.graphics.RectF(one);
        Drawable sign = a == null ? crisp(R.drawable.logo_tile, Belt.width(), Belt.height(), 2) : a.sign.getConstantState() == null ? a.sign : a.sign.getConstantState().newDrawable().mutate();
        boolean whole = a == null || a.banner;
        int colour = from.coat() != 0 ? from.coat() : edge(sign);
        float sw = Math.max(1, sign.getIntrinsicWidth()), sh = Math.max(1, sign.getIntrinsicHeight());
        android.graphics.Paint pen = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        pen.setColor(colour);
        float[] part = {0};
        View v = new View(this) {
            @Override
            protected void onDraw(android.graphics.Canvas c) {
                float p = part[0], round = look.round * u * (1 - p);
                box.set(one.left * (1 - p), one.top * (1 - p), one.right + (getWidth() - one.right) * p, one.bottom + (getHeight() - one.bottom) * p);
                c.drawRoundRect(box, round, round, pen);
                float iw = whole ? w * (1 + 0.9f * p) : Math.min(w * 0.72f, h * 0.5f * sw / sh) * (1 + 0.9f * p), ih = iw * sh / sw;
                sign.setBounds(Math.round(box.centerX() - iw / 2), Math.round(box.centerY() - ih / 2), Math.round(box.centerX() + iw / 2), Math.round(box.centerY() + ih / 2));
                sign.draw(c);
            }
        };
        v.setElevation(80 * u);
        flies = v;
        frame.addView(v, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        android.animation.ValueAnimator go = android.animation.ValueAnimator.ofFloat(0, 1).setDuration(FLIGHT);
        go.setInterpolator(new android.view.animation.PathInterpolator(0.3f, 0, 0.15f, 1));
        go.addUpdateListener(x -> {
            part[0] = (float) x.getAnimatedValue();
            v.invalidate();
        });
        go.start();
        main.postDelayed(this::land, 3000);
    }

    /** The colour at the corner of a banner, which goes on round it. */
    private static int edge(Drawable d) {
        Bitmap b = Bitmap.createBitmap(32, 18, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, 32, 18);
        d.draw(new android.graphics.Canvas(b));
        return b.getPixel(2, 2) | 0xff000000;
    }

    private void land() {
        if (flies == null) return;
        View v = flies;
        flies = null;
        v.animate().alpha(0).setDuration(160).withEndAction(() -> frame.removeView(v)).start();
    }

    /** At once, or when the tile has grown. */
    private void soon(Runnable go) {
        if (flies == null) go.run();
        else main.postDelayed(() -> {
            if (!isDestroyed()) go.run();
        }, FLIGHT);
    }

    /** Where Downloader is had: the store of the television, or its page. */
    void loader() {
        for (String way : new String[]{"market://details?id=" + LOADER, "https://play.google.com/store/apps/details?id=" + LOADER}) try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(way)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        } catch (RuntimeException none) {
            // The next way is tried.
        }
        note(say("refused"));
    }

    boolean page(String action) {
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

    void note(String text) {
        if (note == null) return;
        note.setText(text);
        note.bringToFront();
        note.announceForAccessibility(text);
        note.animate().alpha(1).setDuration(180).start();
        if (gone != null) main.removeCallbacks(gone);
        gone = () -> note.animate().alpha(0).setDuration(240).start();
        main.postDelayed(gone, 3600);
    }

    /* ---- the plugs of the television ---- */

    List<TvInputInfo> inputs() {
        List<TvInputInfo> out = new ArrayList<>();
        TvInputManager all = (TvInputManager) getSystemService(Context.TV_INPUT_SERVICE);
        if (all != null) try {
            for (TvInputInfo one : all.getTvInputList()) if (one.isPassthroughInput() && !one.isHidden(this)) out.add(one);
        } catch (RuntimeException none) {
            // This box has no plugs.
        }
        return out;
    }

    String label(TvInputInfo one) {
        CharSequence own = one.loadCustomLabel(this);
        return String.valueOf(own == null || own.length() == 0 ? one.loadLabel(this) : own);
    }

    void plug(TvInputInfo one) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(one.getId())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException none) {
            note(say("refused"));
        }
    }

    void sources() {
        List<Tile> t = new ArrayList<>();
        for (TvInputInfo one : inputs()) t.add(line(label(one), R.drawable.plug, "", () -> plug(one)));
        if (t.isEmpty()) page(Settings.ACTION_DISPLAY_SETTINGS);
        else side("inputs", say("inputs"), t);
    }

    /** A line of a list. It leads on, and the list closes behind it. */
    Tile line(String name, int sign, String now, Runnable go) {
        return stay(name, sign, now, () -> {
            close();
            go.run();
        });
    }

    Tile stay(String name, int sign, String now, Runnable go) {
        return stay(name, sign, now, 604, go);
    }

    Tile stay(String name, int sign, String now, float w, Runnable go) {
        Tile t = new Tile(this, name, true, u, 28, bold, go);
        t.lay(u, w, 80);
        t.line(sign(sign), now, plain, u);
        return t;
    }

    /* ---- the controls of the television ---- */

    /** "wifi", "cable" or "offline". */
    String way() {
        ConnectivityManager c = getSystemService(ConnectivityManager.class);
        NetworkCapabilities n = c == null ? null : c.getNetworkCapabilities(c.getActiveNetwork());
        if (n == null || !n.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) return "offline";
        return n.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) ? "cable" : "wifi";
    }

    /** By the choice of Android, or by the hand, which opens this screen over the maker's own. */
    boolean isFirst() {
        if (hand && front) return true;
        ResolveInfo now = getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return now != null && now.activityInfo.packageName.equals(getPackageName());
    }

    String bed() {
        return sleep <= 0 ? say("never") : say("minutes", sleep);
    }

    private static final int[] BEDS = {0, 15, 30, 45, 60, 90, 120};
    private Runnable bedding;

    /** The volume: the arrows turn it, and OK silences it. */
    Tile volume(float w) {
        android.media.AudioManager sound = getSystemService(android.media.AudioManager.class);
        if (sound == null || sound.isVolumeFixed()) return null;
        int kind = android.media.AudioManager.STREAM_MUSIC, most = Math.max(1, sound.getStreamMaxVolume(kind));
        Tile[] one = new Tile[1];
        Runnable now = () -> {
            int v = sound.isStreamMute(kind) ? 0 : sound.getStreamVolume(kind);
            one[0].state(v == 0 ? say("quiet") : v * 100 / most + "%");
            one[0].level(v / (float) most, u, w);
        };
        one[0] = stay(say("sound"), R.drawable.sound, "", w, () -> {
            sound.adjustStreamVolume(kind, android.media.AudioManager.ADJUST_TOGGLE_MUTE, 0);
            now.run();
        });
        one[0].dress(look, u);
        now.run();
        one[0].turn = way -> {
            sound.adjustStreamVolume(kind, way > 0 ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER, 0);
            now.run();
        };
        return one[0];
    }

    void rest(int minutes, java.util.function.Consumer<Boolean> then) {
        sleep = minutes;
        ContentValues v = new ContentValues();
        v.put("sleep", minutes);
        tell(v, done -> {
            if (!done) sleep = 0;
            then.accept(done || minutes == 0);
        });
    }

    Tile bed(float w) {
        Tile[] bed = new Tile[1];
        java.util.function.IntConsumer turn = way -> {
            int at = 0;
            for (int i = 0; i < BEDS.length; i++) if (BEDS[i] <= sleep) at = i;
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
        bed[0] = stay(say("sleep"), R.drawable.moon, bed(), w, () -> turn.accept(1));
        return bed[0];
    }

    /** What is wanted often, at the side of the page. */
    void panel() {
        List<Tile> t = new ArrayList<>();
        if (!isFirst()) t.add(line(say("first"), R.drawable.house, "", this::first));
        Tile v = volume(604);
        if (v != null) t.add(v);
        t.add(bed(604));
        t.add(stay(say("look"), R.drawable.brush, say(look.pale() ? "light" : "night"), () -> {
            Look now = look();
            own.put("follow", false);
            own.put("auto", false);
            choose("look", now.pale() ? "night" : "light");
            redraw(null);
        }));
        t.add(line(say("net"), R.drawable.net, say(way()), () -> page(Settings.ACTION_WIFI_SETTINGS)));
        t.add(line(say("blue"), R.drawable.blue, "", () -> blue.open()));
        t.add(line(say("pair"), R.drawable.phone, "", () -> studio("{\"pair\":true}")));
        t.add(line(say("control"), R.drawable.sliders, "", () -> control.open(0)));
        t.add(line(say("power"), R.drawable.power, "", this::off));
        side("panel", say("panel"), t);
    }

    void away() {
        List<Tile> t = new ArrayList<>();
        for (App a : every) if (!all.contains(a)) t.add(line(a.name, R.drawable.grid, say("show"), () -> unhide(a)));
        side("away", say("away"), t);
    }

    void needHand() {
        note(say("hand-need"));
        main.postDelayed(() -> page(Settings.ACTION_ACCESSIBILITY_SETTINGS), 2600);
    }

    void off() {
        ContentValues v = new ContentValues();
        v.put("power", true);
        tell(v, done -> {
            if (!done) needHand();
        });
    }

    /** Asked once: the look, and whether this is to be the first screen. */
    private void offer() {
        ask = true;
        if (box().getBoolean("asked", false) || isFirst() && own.has("look")) return;
        main.postDelayed(() -> {
            if (isDestroyed() || !layers.isEmpty() || !hasWindowFocus()) return;
            box().edit().putBoolean("asked", true).apply();
            if (own.has("look")) offerFirst();
            else control.hello(this::offerFirst);
        }, 1400);
    }

    private void offerFirst() {
        if (isFirst()) return;
        side("offer", say("first-ask"), new ArrayList<>(List.of(line(say("first"), R.drawable.house, "", this::first), line(say("later"), R.drawable.clock, "", () -> {
        }))));
    }

    /** Some televisions let the person choose. On the others the hand of Infinity Studio opens this screen with the home key. */
    void first() {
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

    /** Every app, five in a line, and above them the kinds. */
    void every(int kind) {
        List<Tile> t = new ArrayList<>();
        Layer l = sheet("apps", say("apps"), 0);
        String[] kinds = {"kind-all", "kind-film", "kind-game", "kind-tool"};
        float x = EDGE;
        for (int i = 0; i < kinds.length; i++) {
            int mine = i;
            String n = say(kinds[i]);
            float w = wide(n, bold, 26) + 64;
            Tile one = new Tile(this, n, true, u, 26, bold, () -> {
                close();
                every(mine);
                layers.peek().tiles.get(mine).requestFocus();
            });
            one.lay(u, w, 60);
            one.dress(look, u);
            if (i == kind) one.chosen(look.gold, u);
            put(l.inside, one, x, 168, w, 60);
            l.tiles.add(one);
            x += w + 14;
        }
        int n = 0;
        Tile lit = null;
        for (App a : all) {
            if (kind > 0 && a.kind != kind) continue;
            Tile[] me = new Tile[1];
            Tile one = me[0] = new Tile(this, a.name, false, u, 28, bold, () -> {
                if (!a.missing && !own.locked(a.id)) fly(me[0], a);
                close();
                open(a.id);
            }).named();
            dress(one, a);
            one.lay(u, 318, 179);
            one.dress(look, u);
            if (!a.missing) one.hold = () -> {
                close();
                options(a);
            };
            put(l.inside, one, EDGE + n % 5 * 352.5f, 282 + n / 5 * 258, 318, 232);
            l.tiles.add(one);
            if (lit == null) lit = one;
            n++;
        }
        show(l, lit == null ? l.tiles.get(kind) : lit, 282 + (n / 5 + 1) * 258 + 80);
    }

    /* ---- what lies over the page ---- */

    /** `w` is how wide it is at the side where reading ends, or nothing for the whole screen. */
    Layer sheet(String kind, String name, float w) {
        Layer l = new Layer();
        l.kind = kind;
        View lit = getCurrentFocus();
        l.back = lit;
        l.view = new FrameLayout(this);
        l.view.setClipChildren(false);
        l.view.setClickable(true);
        l.view.setElevation((40 + layers.size()) * u);
        if (w > 0) {
            l.view.setBackgroundColor(look.night & 0xffffff | 0xb8000000);
            // A card that stands free at the side, as tall as what it holds.
            l.board = new View(this);
            GradientDrawable d = new GradientDrawable();
            d.setColor(Look.mix(look.night, look.field, look.pale() ? 0.5f : 0.4f));
            d.setCornerRadius(38 * u);
            d.setStroke(Math.max(1, Math.round(1.5f * u)), look.line());
            l.board.setBackground(d);
            l.board.setElevation(24 * u);
            put(l.view, l.board, 1920 - w + 16, 28, w - 44, 1024);
        } else l.view.setBackground(look.ground(getResources(), rtl(), 1080));
        l.inside = new FrameLayout(this);
        l.inside.setClipChildren(false);
        l.inside.setElevation(25 * u);
        TextView title = text(bold, w > 0 ? 38 : 48, look.text);
        title.setText(name);
        title.setMaxLines(w > 0 ? 2 : 1);
        if (w > 0) put(l.inside, title, 1920 - w + 48, 74, w - 96, 104);
        else put(l.inside, title, EDGE, 74, 1400, 70);
        return l;
    }

    void show(Layer l, Tile lit, float tall) {
        for (Tile t : l.tiles) watch(l, t);
        l.view.addView(l.inside, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, Math.round(Math.max(1080, tall) * u), Gravity.TOP | Gravity.LEFT));
        frame.addView(l.view, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        layers.push(l);
        l.view.setAlpha(0);
        l.view.animate().alpha(1).setDuration(180).start();
        if (l.board != null && own.on("motion", true)) for (View v : new View[]{l.board, l.inside}) {
            v.setTranslationX((rtl() ? -120 : 120) * u);
            v.animate().translationX(0).setDuration(360).setInterpolator(Tile.EASE).start();
        }
        run();
        if (lit != null) lit.requestFocus();
    }

    /** What is lit is always wholly on the screen. */
    void watch(Layer l, Tile t) {
        t.setOnFocusChangeListener((v, on) -> {
            if (!on) return;
            View box = (View) t.getParent();
            FrameLayout.LayoutParams at = (FrameLayout.LayoutParams) t.getLayoutParams();
            float had = box.getTag() instanceof Float ? (Float) box.getTag() : 0, up = had, top = at.topMargin / u, foot = top + at.height / u;
            if (foot - up > l.low) up = foot - l.low;
            if (top - up < 200) up = Math.max(0, top - 280);
            if (top <= 300) up = 0;
            if (up != had) {
                box.setTag(up);
                box.animate().translationY(-up * u).setDuration(240).setInterpolator(Tile.EASE).start();
            }
        });
    }

    void side(String kind, String name, List<Tile> tiles) {
        if (tiles.isEmpty()) return;
        Layer l = sheet(kind, name, 700);
        float y = 196;
        for (Tile t : tiles) {
            t.dress(look, u);
            put(l.inside, t, 1920 - 700 + 48, y, 604, 80);
            l.tiles.add(t);
            y += 94;
        }
        l.board.getLayoutParams().height = Math.round(Math.min(1024, y + 26 - 28) * u);
        show(l, tiles.get(0), y + 60);
    }

    Layer top() {
        return layers.peek();
    }

    void close() {
        Layer l = layers.poll();
        if (l == null) return;
        led = "";
        if (l.gone != null) l.gone.run();
        l.view.animate().cancel();
        frame.removeView(l.view);
        View to = l.back;
        if (to != null && to.isAttachedToWindow() && to.isShown()) to.requestFocus();
        else if (!layers.isEmpty() && !layers.peek().tiles.isEmpty()) layers.peek().tiles.get(0).requestFocus();
        else if (on != null) on.things.get(Math.min(on.at, on.things.size() - 1)).requestFocus();
        run();
        about();
    }

    /** From one thing that lies over the page to another. */
    void leave(String to) {
        shutAll();
        led = "";
        lead(to);
    }

    void shutAll() {
        while (!layers.isEmpty()) close();
    }
}
