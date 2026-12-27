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
    private static final int STEP = 292, WIDE = 264, TALL = 148, EDGE = 96;

    private static final class App {
        String id, name;
        Drawable sign;
        boolean banner;
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newFixedThreadPool(3);
    private final Map<String, Bitmap> pictures = new HashMap<>();
    private final Map<String, App> signs = new HashMap<>();
    private FrameLayout frame, row, sheet;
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
    private List<App> all = new ArrayList<>();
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
        close();
        if (play != null) play.requestFocus();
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
            List<App> found = look(x == null ? null : x.optJSONArray("order"));
            JSONObject got = x;
            main.post(() -> {
                if (mine != turn || isDestroyed()) return;
                boolean same = names(found).equals(names(all));
                all = found;
                if (got != null) {
                    getPreferences(MODE_PRIVATE).edit().putString("shelf", got.toString()).apply();
                    take(got);
                }
                if (!same || row == null) dressed = "";
                draw();
            });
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
        frame.addView(v, at);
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
            View lit = getCurrentFocus();
            int was = lit instanceof Tile ? apps.indexOf(lit) : -1;
            boolean sheet = this.sheet != null;
            close();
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
            String[] names = {"find", "net", "set"};
            int[] marks = {R.drawable.find, R.drawable.net, R.drawable.gear};
            Runnable[] does = {() -> studio("{\"find\":true}"), () -> page(Settings.ACTION_WIFI_SETTINGS), this::settings};
            for (int i = 0; i < 3; i++) {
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
            shelve(rtl);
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
            if (was >= 0 && was < apps.size()) apps.get(was).requestFocus();
            else play.requestFocus();
            if (sheet) every();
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
        for (App a : all.subList(0, Math.min(12, all.size()))) apps.add(tile(a));
        if (!inputs().isEmpty()) apps.add(new Tile(this, say("inputs"), false, u, 32, bold, this::sources));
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
    }

    private Tile tile(App a) {
        Tile t = new Tile(this, a.name, false, u, 30, bold, () -> open(a.id));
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
        if (screen == null) return;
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
                    while (how.outWidth / (how.inSampleSize * 2) >= 1000) how.inSampleSize *= 2;
                    how.inJustDecodeBounds = false;
                    b = BitmapFactory.decodeByteArray(all.toByteArray(), 0, all.size(), how);
                }
            } catch (IOException | RuntimeException none) {
                // The sign of the app stays on the screen.
            } finally {
                if (line != null) line.disconnect();
            }
            Bitmap done = b;
            if (done != null) main.post(() -> {
                if (pictures.size() > 12) pictures.clear();
                pictures.put(from, done);
                if (!isDestroyed()) film();
            });
        });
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
        if (it.getAction() == KeyEvent.ACTION_DOWN && (it.getRepeatCount() == 0 || !k.matches("ok|back|menu") && it.getRepeatCount() % 2 == 0)) press(k);
        return true;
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
        View lit = getCurrentFocus();
        int way = "left".equals(k) ? -1 : "right".equals(k) ? 1 : 0;
        if ("ar".equals(tongue)) way = -way;
        if ("back".equals(k)) {
            if (sheet != null) close();
            else play.requestFocus();
            return;
        }
        if ("ok".equals(k)) {
            if (lit instanceof Tile) ((Tile) lit).go.run();
            else play.requestFocus();
            return;
        }
        if (sheet != null) {
            int at = list.indexOf(lit), to = at + (way != 0 ? columns == 1 ? 0 : way : "down".equals(k) ? columns : "up".equals(k) ? -columns : 0);
            if (at < 0) to = 0;
            if (to >= list.size() && at / columns < (list.size() - 1) / columns) to = list.size() - 1;
            if (to >= 0 && to < list.size() && !(way != 0 && to / columns != at / columns)) list.get(to).requestFocus();
            return;
        }
        if ("menu".equals(k)) {
            settings();
            return;
        }
        int app = lit instanceof Tile ? apps.indexOf(lit) : -1, tool = lit instanceof Tile ? tools.indexOf(lit) : -1;
        if (app >= 0) {
            if ("up".equals(k)) {
                slide(0);
                play.requestFocus();
            } else if (way != 0 && app + way >= 0 && app + way < apps.size()) {
                slide(app + way);
                apps.get(app + way).requestFocus();
            }
        } else if (tool >= 0) {
            // The three stand at the left in every language.
            int step = "left".equals(k) ? -1 : "right".equals(k) ? 1 : 0;
            if ("down".equals(k) || step > 0 && tool == tools.size() - 1) play.requestFocus();
            else if (step != 0 && tool + step >= 0) tools.get(tool + step).requestFocus();
        } else {
            if ("down".equals(k)) {
                slide(0);
                apps.get(0).requestFocus();
            } else if ("up".equals(k)) tools.get(tools.size() - 1).requestFocus();
            else if (way != 0 && film + way >= 0 && film + way < films.length()) film += way;
        }
        film();
    }

    private void slide(int to) {
        float by = Math.max(0, to - 4) * STEP * u;
        row.animate().translationX("ar".equals(tongue) ? by : -by).setDuration(260).setInterpolator(Tile.EASE).start();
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

    private void sources() {
        List<Tile> t = new ArrayList<>();
        for (TvInputInfo one : inputs()) {
            CharSequence own = one.loadCustomLabel(this);
            t.add(line(String.valueOf(own == null || own.length() == 0 ? one.loadLabel(this) : own), () -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(one.getId())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (RuntimeException none) {
                    note(say("refused"));
                }
            }));
        }
        sheet(say("inputs"), t, 1, 560, 84);
    }

    private Tile line(String name, Runnable go) {
        Tile t = new Tile(this, name, true, u, 30, bold, () -> {
            close();
            go.run();
        });
        t.lay(u, 560, 84);
        return t;
    }

    private void settings() {
        List<Tile> t = new ArrayList<>();
        t.add(line(say("first"), this::first));
        t.add(line(say("tv"), () -> page(Settings.ACTION_SETTINGS)));
        t.add(line(say("net"), () -> page(Settings.ACTION_WIFI_SETTINGS)));
        sheet(say("set"), t, 1, 560, 84);
    }

    /** Some televisions let the person choose. On the others the hand of Infinity Studio opens this screen with the home key. */
    private void first() {
        try {
            ContentValues v = new ContentValues();
            v.put("front", true);
            getContentResolver().update(SHELF, v, null, null);
        } catch (RuntimeException none) {
            // Without Infinity Studio only the choice of the television is left.
        }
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
            Tile one = tile(a);
            one.lay(u, WIDE, TALL);
            t.add(one);
        }
        if (t.isEmpty()) return;
        sheet(say("all"), t, 5, WIDE, TALL + 70);
    }

    private void sheet(String name, List<Tile> tiles, int columns, float w, float h) {
        close();
        if (tiles.isEmpty()) return;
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
        list = new ArrayList<>();
        s.animate().cancel();
        frame.removeView(s);
        life.run(true);
        if (!apps.isEmpty()) (columns == 5 ? apps.get(apps.size() - 1) : play).requestFocus();
        film();
    }
}
