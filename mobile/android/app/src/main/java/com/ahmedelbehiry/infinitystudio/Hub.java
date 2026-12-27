package com.ahmedelbehiry.infinitystudio;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.Configuration;
import android.media.AudioManager;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.security.GeneralSecurityException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** The television of the home as the phones of the person reach it. It goes on behind other apps, so that a phone can bring this one back. */
final class Hub implements Wire.House {
    static final String TYPE = "_infinity-tv._tcp", LAUNCHER = "com.ahmedelbehiry.infinitylauncher", PERMIT = "com.ahmedelbehiry.infinitystudio.permission.HOME", KEY = "com.ahmedelbehiry.infinitystudio.KEY";
    /** While the person has made no order, these stand first, here and in the launcher (Home.KNOWN). */
    private static final List<String> FIRST = List.of("com.google.android.youtube.tv", "com.amazon.firetv.youtube", "com.netflix.ninja", "net.mbc.shahidTV", "net.mbc.shahid", "com.amazon.amazonvideo.livingroom", "com.disney.disneyplus", "com.apple.atve.androidtv.appletv", "com.spotify.tv.android");
    private static final int GUESTS = 12, TRIES = 8;
    private static Hub only;
    private static Boolean here;

    interface Ear {
        void tell(String event, String text);

        boolean shown();
    }

    private final Context app;
    private final SharedPreferences store;
    private final Accounts accounts;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService out = Executors.newSingleThreadExecutor(), rooms = Executors.newCachedThreadPool();
    private final ScheduledExecutorService clock = Executors.newSingleThreadScheduledExecutor();
    private final Map<String, Wire> lines = new HashMap<>();
    private final Map<String, JSONObject> phones = new LinkedHashMap<>();
    private final Deque<String> waiting = new ArrayDeque<>();
    private final AtomicInteger guests = new AtomicInteger();
    private volatile Ear ear;
    private volatile int port;
    private ServerSocket door;
    private boolean pairing, ready;
    private String code = "";
    private int failed;

    static synchronized Hub of(Context any) {
        if (only == null) only = new Hub(any.getApplicationContext());
        return only;
    }

    /** Whether this is a television. Many boxes say nothing of it, but have neither a battery nor a telephone. */
    static synchronized boolean here(Context from) {
        if (here != null) return here;
        PackageManager has = from.getPackageManager();
        UiModeManager mode = from.getSystemService(UiModeManager.class);
        boolean tv = mode != null && mode.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION || has.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || has.hasSystemFeature("amazon.hardware.fire_tv");
        if (!tv && !has.hasSystemFeature(PackageManager.FEATURE_TELEPHONY) && !has.hasSystemFeature("android.hardware.type.pc")) {
            Intent power = from.getApplicationContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            tv = power != null && !power.getBooleanExtra(BatteryManager.EXTRA_PRESENT, true);
        }
        return here = tv;
    }

    private Hub(Context app) {
        this.app = app;
        store = app.getSharedPreferences("hub", Context.MODE_PRIVATE);
        accounts = Accounts.of(app);
        if (store.getString("id", "").isEmpty()) store.edit().putString("id", name()).apply();
        String kept = store.getString("phones", "");
        if (!kept.isEmpty()) try {
            JSONArray list = new JSONArray(Accounts.unlock(kept));
            for (int i = 0; i < list.length(); i++) phones.put(list.getJSONObject(i).getString("id"), list.getJSONObject(i));
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException lost) {
            // The lock of this television is new, so the phones join again.
        }
        clock.scheduleWithFixedDelay(() -> say("{\"op\":\"ping\"}"), 5, 5, TimeUnit.SECONDS);
    }

    /** A name that no two of them share. */
    static String name() {
        StringBuilder hex = new StringBuilder();
        for (byte b : Wire.luck(6)) hex.append(String.format(Locale.ROOT, "%02x", b));
        return hex.toString();
    }

    static String called(Context app) {
        String own = Settings.Global.getString(app.getContentResolver(), Settings.Global.DEVICE_NAME);
        return own == null || own.trim().isEmpty() ? Build.MODEL : own.trim();
    }

    private String id() {
        return store.getString("id", "");
    }

    private String title() {
        String own = store.getString("name", "");
        return own.isEmpty() ? called(app) : own;
    }

    synchronized boolean known() {
        return !phones.isEmpty();
    }

    /* ---- the door ---- */

    /** Opens the door for the phones, if it is not open. */
    synchronized void wake() {
        if (door != null) return;
        try {
            door = new ServerSocket();
            door.setReuseAddress(true);
            try {
                door.bind(new java.net.InetSocketAddress(Wire.PORT));
            } catch (IOException taken) {
                door.close();
                door = new ServerSocket(0);
            }
        } catch (IOException none) {
            door = null;
            return;
        }
        port = door.getLocalPort();
        ServerSocket mine = door;
        Thread wait = new Thread(() -> {
            while (!mine.isClosed()) try {
                Socket s = mine.accept();
                if (!home(s.getInetAddress()) || guests.incrementAndGet() > GUESTS) {
                    if (guests.get() > GUESTS) guests.decrementAndGet();
                    s.close();
                    continue;
                }
                rooms.execute(() -> {
                    try {
                        guest(s);
                    } finally {
                        guests.decrementAndGet();
                    }
                });
            } catch (IOException over) {
                if (!mine.isClosed()) android.os.SystemClock.sleep(300);
            }
        }, "hub");
        wait.setDaemon(true);
        wait.start();
        announce();
    }

    private static boolean home(InetAddress a) {
        return a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.getAddress().length == 16 && (a.getAddress()[0] & 0xfe) == 0xfc;
    }

    private NsdManager.RegistrationListener told;

    private void announce() {
        NsdManager net = app.getSystemService(NsdManager.class);
        if (net == null) return;
        if (told != null) try {
            net.unregisterService(told);
        } catch (IllegalArgumentException gone) {
            // It was not there.
        }
        NsdServiceInfo me = new NsdServiceInfo();
        me.setServiceType(TYPE);
        me.setServiceName("Infinity-" + id());
        me.setPort(port);
        me.setAttribute("id", id());
        String title = title();
        me.setAttribute("name", title.substring(0, Math.min(40, title.length())));
        told = new NsdManager.RegistrationListener() {
            @Override
            public void onServiceRegistered(NsdServiceInfo it) {
            }

            @Override
            public void onRegistrationFailed(NsdServiceInfo it, int why) {
            }

            @Override
            public void onServiceUnregistered(NsdServiceInfo it) {
            }

            @Override
            public void onUnregistrationFailed(NsdServiceInfo it, int why) {
            }
        };
        try {
            net.registerService(me, NsdManager.PROTOCOL_DNS_SD, told);
        } catch (RuntimeException refused) {
            // The address under the number still brings a phone here.
        }
    }

    private String address() {
        try {
            for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!net.isUp() || net.isLoopback() || net.isPointToPoint()) continue;
                for (InetAddress a : Collections.list(net.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) return a.getHostAddress() + (port == Wire.PORT ? "" : ":" + port);
            }
        } catch (SocketException | RuntimeException none) {
            // It is not on a network.
        }
        return "";
    }

    /** A number for one try. */
    @Override
    public synchronized String code() {
        if (!pairing || code.isEmpty()) return null;
        String now = code;
        code = "";
        return now;
    }

    @Override
    public synchronized byte[] key(String phone) {
        JSONObject p = phones.get(phone);
        return p == null ? null : java.util.Base64.getDecoder().decode(p.optString("key"));
    }

    private void number() {
        code = String.format(Locale.ROOT, "%04d", new java.security.SecureRandom().nextInt(10000));
    }

    private void guest(Socket s) {
        Wire w = null;
        boolean in = false;
        try {
            w = new Wire(s);
            boolean named;
            try {
                named = w.answer(id(), title(), this);
            } finally {
                synchronized (this) {
                    // The number was used, whatever came of it.
                    if (pairing && code.isEmpty()) {
                        if (w.fresh && !w.id.isEmpty()) pairing = false;
                        else if (++failed < TRIES) number();
                        else pairing = false;
                    }
                }
            }
            if (!named) return;
            in = true;
            Wire old;
            synchronized (this) {
                if (!w.fresh && !phones.containsKey(w.id)) return;
                old = lines.put(w.id, w);
                if (w.fresh) phones.put(w.id, new JSONObject().put("id", w.id).put("name", w.name).put("key", java.util.Base64.getEncoder().encodeToString(w.kept)));
                else if (!w.name.isEmpty()) phones.get(w.id).put("name", w.name);
                keep();
            }
            if (old != null) old.close();
            main.post(() -> HubService.show(app));
            tell();
            w.patience(17000);
            while (true) hear(w, w.read());
        } catch (IOException | JSONException | RuntimeException over) {
            // The phone went away, or was never let in.
        } finally {
            if (w != null) {
                w.close();
                synchronized (this) {
                    if (in && lines.get(w.id) == w) lines.remove(w.id);
                }
            } else try {
                s.close();
            } catch (IOException ignored) {
                // It is shut.
            }
            tell();
        }
    }

    private void keep() {
        try {
            store.edit().putString("phones", Accounts.lock(new JSONArray(phones.values()).toString())).apply();
        } catch (GeneralSecurityException | IOException lost) {
            // They stay until the television is started again.
        }
    }

    /* ---- what the page asks for ---- */

    void ear(Ear ear) {
        this.ear = ear;
        if (ear == null) synchronized (this) {
            ready = false;
        }
    }

    synchronized JSONObject open(boolean on) {
        pairing = on;
        failed = 0;
        code = "";
        if (on) {
            wake();
            number();
        }
        return state();
    }

    synchronized JSONObject state() {
        try {
            JSONArray list = new JSONArray();
            for (JSONObject p : phones.values()) list.put(new JSONObject().put("id", p.getString("id")).put("name", p.optString("name")).put("on", lines.containsKey(p.getString("id"))));
            return new JSONObject().put("name", title()).put("code", pairing ? code : "").put("at", address()).put("hand", Hand.on()).put("version", Gift.version(app)).put("renew", Renew.can(app)).put("launcher", installed(app, LAUNCHER)).put("phones", list);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void tell() {
        Ear to = ear;
        if (to != null) to.tell("hub", state().toString());
    }

    /** The page listens now, and gets what came before it was there. */
    void ready() {
        List<String> all;
        synchronized (this) {
            ready = true;
            all = new ArrayList<>(waiting);
            waiting.clear();
        }
        Ear to = ear;
        if (to != null) for (String x : all) to.tell("far", x);
    }

    void part(String phone) {
        Wire w;
        synchronized (this) {
            if (phones.remove(phone) == null) return;
            keep();
            w = lines.remove(phone);
        }
        if (w != null) w.close();
        if (!known()) HubService.hide(app);
        tell();
    }

    void rename(String name) {
        store.edit().putString("name", name.trim().substring(0, Math.min(40, name.trim().length()))).apply();
        if (port != 0) main.post(this::announce);
        tell();
    }

    void say(String text) {
        List<Wire> all;
        synchronized (this) {
            all = new ArrayList<>(lines.values());
        }
        if (all.isEmpty()) return;
        out.execute(() -> {
            try {
                JSONObject x = new JSONObject(text);
                for (Wire w : all) try {
                    w.send(x);
                } catch (IOException gone) {
                    w.close();
                }
            } catch (JSONException broken) {
                // Not a letter of the page.
            }
        });
    }

    private void say(JSONObject x) {
        say(x.toString());
    }

    /* ---- what a phone asks for ---- */

    private void hear(Wire from, JSONObject x) throws JSONException {
        String op = x.optString("op");
        Ear to = ear;
        boolean open = to != null && to.shown();
        switch (op) {
            case "ping":
                return;
            case "part":
                part(from.id);
                return;
            case "give":
                take(from, x);
                return;
            case "renew":
                // Android shows its question only over an app that is in sight.
                if (!open) {
                    say(new JSONObject().put("op", "renewed").put("state", "away"));
                    main.post(this::front);
                } else Renew.begin(app, from.host(), x);
                return;
            case "key":
                main.post(this::awake);
                if (open) to.tell("key", x.optString("k"));
                else main.post(() -> press(x.optString("k")));
                return;
            case "hello":
                if (!open) {
                    away();
                    still();
                    if (to == null) return;
                }
                break;
            case "do":
                if (own(x)) return;
                if (!open && talk(x)) return;
                if (!open && act(x)) return;
                break;
            default:
        }
        pass(x);
    }

    /** What is said to the phone goes to the launcher while that is on the screen: how loud, the words so far, and the whole wish. */
    private boolean talk(JSONObject x) {
        String cmd = x.optString("cmd");
        Intent it = new Intent(KEY).setPackage(LAUNCHER).putExtra("key", cmd);
        if ("ear".equals(cmd)) {
            app.sendBroadcast(it.putExtra("ear", x.toString()), PERMIT);
            return true;
        }
        if (!"ask".equals(cmd)) return false;
        app.sendOrderedBroadcast(it.putExtra("words", x.optString("text")), PERMIT, new android.content.BroadcastReceiver() {
            @Override
            public void onReceive(Context from, Intent sent) {
                if (getResultCode() == Activity.RESULT_OK) return;
                // The launcher is not in sight, so this app answers.
                front();
                pass(x);
            }
        }, main, Activity.RESULT_CANCELED, null, null);
        return true;
    }

    private void pass(JSONObject x) {
        Ear to = ear;
        boolean later;
        synchronized (this) {
            later = to == null || !ready;
            if (later && waiting.size() < 20) waiting.add(x.toString());
        }
        if (later) main.post(this::front);
        else to.tell("far", x.toString());
    }

    /** Opens a part of the launcher: its controls, its settings, its apps, or an app that it keeps behind the secret number. */
    void door(String cmd) {
        // The launcher hears this while it is on the screen. From below another app Android lets only the page or the hand open it.
        app.sendBroadcast(new Intent(KEY).setPackage(LAUNCHER).putExtra("key", cmd), PERMIT);
        Intent go = new Intent(Intent.ACTION_MAIN).setClassName(LAUNCHER, LAUNCHER + ".Home").putExtra("go", cmd).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Hand.open(go)) return;
        try {
            app.startActivity(go);
        } catch (RuntimeException refused) {
            android.util.Log.w("Hub", refused);
        }
    }

    private boolean shut(String name) {
        try {
            JSONObject own = new JSONObject(own());
            return own.optBoolean("pinned") && own.optString("locked").contains('"' + name + '"');
        } catch (JSONException none) {
            return false;
        }
    }

    /** What the television itself does, whatever is on its screen. */
    private boolean own(JSONObject x) {
        String cmd = x.optString("cmd");
        if ("sleep".equals(cmd)) main.post(() -> sleep(x.optInt("m")));
        else if ("inputs".equals(cmd) || "panel".equals(cmd)) main.post(() -> door(cmd));
        else return false;
        return true;
    }

    /* ---- the time to sleep ---- */

    private long bed;
    private final Runnable soon = this::warn, now = this::rest;

    /** The television goes to sleep by itself after so many minutes. None takes it back. False without the hand, which alone can do it. */
    boolean sleep(int minutes) {
        main.removeCallbacks(soon);
        main.removeCallbacks(now);
        bed = 0;
        if (minutes > 0 && !Hand.on()) {
            power();
            still();
            return false;
        }
        if (minutes > 0) {
            long ms = Math.min(minutes, 600) * 60000L;
            bed = android.os.SystemClock.elapsedRealtime() + ms;
            main.postDelayed(soon, Math.max(0, ms - 60000));
            main.postDelayed(now, ms);
        }
        still();
        app.getContentResolver().notifyChange(Shelf.AT, null);
        return true;
    }

    int bed() {
        return bed == 0 ? 0 : (int) Math.max(1, (bed - android.os.SystemClock.elapsedRealtime() + 59000) / 60000);
    }

    private void still() {
        try {
            say(new JSONObject().put("op", "sleep").put("left", bed()));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void warn() {
        Ear to = ear;
        if (to != null && to.shown()) to.tell("far", "{\"op\":\"do\",\"cmd\":\"sleepy\"}");
        else android.widget.Toast.makeText(app, sleepy(), android.widget.Toast.LENGTH_LONG).show();
    }

    private String sleepy() {
        String tongue = "ar";
        try {
            tongue = new JSONObject(store.getString("shelf", "{}")).optString("tongue", "ar");
        } catch (JSONException none) {
            // The first language stays.
        }
        return switch (tongue) {
            case "en" -> "The TV goes to sleep in one minute";
            case "fr" -> "La télé s'éteint dans une minute";
            case "it" -> "La TV si spegne tra un minuto";
            case "es" -> "La tele se apaga en un minuto";
            default -> "سيتوقف التلفاز بعد دقيقة";
        };
    }

    private void rest() {
        bed = 0;
        press("pause");
        power();
        still();
    }

    /** Somebody is still there: a key in the last minute lets the evening go on. */
    void awake() {
        if (bed != 0 && bed - android.os.SystemClock.elapsedRealtime() < 60000) sleep(0);
    }

    /** What works without the page. True when nothing is left for it. */
    private boolean act(JSONObject x) throws JSONException {
        switch (x.optString("cmd")) {
            case "volume":
                volume(app, x.optDouble("v", 0.5));
                return true;
            case "power":
                power();
                return true;
            case "launch":
                main.post(() -> launch(x.optString("id")));
                return true;
            case "toggle":
                main.post(() -> press("toggle"));
                return true;
            case "hand":
                return false;
            default:
                main.post(this::front);
                return false;
        }
    }

    void away() {
        try {
            say(new JSONObject().put("op", "away").put("vol", volume(app)));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static double volume(Context app) {
        AudioManager sound = app.getSystemService(AudioManager.class);
        return sound.getStreamVolume(AudioManager.STREAM_MUSIC) / (double) Math.max(1, sound.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
    }

    static void volume(Context app, double v) {
        AudioManager sound = app.getSystemService(AudioManager.class);
        sound.setStreamVolume(AudioManager.STREAM_MUSIC, (int) Math.round(Math.max(0, Math.min(1, v)) * sound.getStreamMaxVolume(AudioManager.STREAM_MUSIC)), 0);
    }

    /** A key while another app fills the screen. */
    private void press(String k) {
        Integer media = Map.of("play", KeyEvent.KEYCODE_MEDIA_PLAY, "pause", KeyEvent.KEYCODE_MEDIA_PAUSE, "toggle", KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, "forward", KeyEvent.KEYCODE_MEDIA_FAST_FORWARD, "rewind", KeyEvent.KEYCODE_MEDIA_REWIND, "next", KeyEvent.KEYCODE_MEDIA_NEXT, "previous", KeyEvent.KEYCODE_MEDIA_PREVIOUS).get(k);
        if (media != null) {
            AudioManager sound = app.getSystemService(AudioManager.class);
            sound.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, media));
            sound.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, media));
        } else if ("home".equals(k)) front();
        else if (!Hand.press(k)) app.sendBroadcast(new Intent(KEY).setPackage(LAUNCHER).putExtra("key", k), PERMIT);
    }

    /** Brings the app to the front. Android lets the first screen do it where it does not let this service. */
    private void front() {
        Ear to = ear;
        if (to != null && to.shown()) return;
        app.sendBroadcast(new Intent(KEY).setPackage(LAUNCHER).putExtra("key", "studio"), PERMIT);
        try {
            app.startActivity(new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        } catch (RuntimeException refused) {
            // The launcher does it, or the person.
        }
    }

    private void take(Wire from, JSONObject x) throws JSONException {
        JSONObject back = new JSONObject().put("op", "gave");
        try {
            JSONObject told = new JSONObject().put("op", "given");
            if (x.has("accounts")) {
                back.put("ids", accounts.take(x.getJSONArray("accounts")));
                told.put("accounts", true);
            }
            if (!x.optString("mind").isEmpty()) {
                new Mind(app).save(x.getString("mind"));
                told.put("mind", true);
            }
            if (x.optJSONObject("cloud") != null) new Cloud(app).take(x.getJSONObject("cloud"));
            Ear to = ear;
            if (to != null) to.tell("far", told.toString());
        } catch (IOException | RuntimeException broken) {
            back.put("error", "line");
        }
        out.execute(() -> {
            try {
                from.send(back);
            } catch (IOException gone) {
                from.close();
            }
        });
    }

    /* ---- the other apps of the television ---- */

    static boolean installed(Context app, String name) {
        try {
            app.getPackageManager().getPackageInfo(name, 0);
            return true;
        } catch (PackageManager.NameNotFoundException none) {
            return false;
        }
    }

    JSONArray apps() throws JSONException {
        PackageManager has = app.getPackageManager();
        Map<String, String> all = new LinkedHashMap<>();
        for (String kind : new String[]{Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER}) for (ResolveInfo one : has.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(kind), 0)) {
            ApplicationInfo it = one.activityInfo.applicationInfo;
            // A plain program that came with the television is a part of it, not something to watch.
            if (Intent.CATEGORY_LAUNCHER.equals(kind) && (it.flags & ApplicationInfo.FLAG_SYSTEM) != 0 || it.packageName.equals(app.getPackageName()) || it.packageName.equals(LAUNCHER)) continue;
            all.putIfAbsent(it.packageName, String.valueOf(one.loadLabel(has)));
        }
        List<String> names = new ArrayList<>(all.keySet());
        JSONArray order = new JSONArray(store.getString("order", "[]"));
        Map<String, Integer> place = new HashMap<>();
        for (int i = 0; i < FIRST.size(); i++) place.put(FIRST.get(i), 1000 + i);
        for (int i = 0; i < order.length(); i++) place.put(order.getString(i), i);
        names.sort((a, b) -> {
            int d = Integer.compare(place.getOrDefault(a, 9999), place.getOrDefault(b, 9999));
            return d != 0 ? d : all.get(a).compareToIgnoreCase(all.get(b));
        });
        JSONArray list = new JSONArray();
        String hidden = store.getString("hidden", "[]");
        for (String n : names) list.put(new JSONObject().put("id", n).put("name", all.get(n)).put("hidden", hidden.contains("\"" + n + "\"")));
        return list;
    }

    boolean launch(String name) {
        if (shut(name)) {
            // The number is asked for on the television, whoever wants the app.
            main.post(() -> door("app:" + name));
            return true;
        }
        PackageManager has = app.getPackageManager();
        Intent go = has.getLeanbackLaunchIntentForPackage(name);
        if (go == null) go = has.getLaunchIntentForPackage(name);
        if (go == null) return false;
        try {
            app.startActivity(go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            app.sendBroadcast(new Intent(KEY).setPackage(LAUNCHER).putExtra("key", "open").putExtra("app", name), PERMIT);
            return true;
        } catch (RuntimeException refused) {
            return false;
        }
    }

    void order(JSONArray list) {
        store.edit().putString("order", list.toString()).apply();
        app.getContentResolver().notifyChange(Shelf.AT, null);
    }

    /** The apps that the person does not want to see on the first screen. */
    void hidden(JSONArray list) {
        store.edit().putString("hidden", list.toString().replace("\\/", "/")).apply();
        app.getContentResolver().notifyChange(Shelf.AT, null);
    }

    void shelf(String text) {
        store.edit().putString("shelf", text).apply();
        app.getContentResolver().notifyChange(Shelf.AT, null);
    }

    /** What the person chose for the first screen: its look, its rows, its sounds. It travels with the safe copy. The newer of two stays. */
    void own(String text) throws JSONException {
        JSONObject now = new JSONObject(text);
        if (now.optLong("at") < new JSONObject(own()).optLong("at")) return;
        store.edit().putString("own", now.toString()).apply();
        app.getContentResolver().notifyChange(Shelf.AT, null);
    }

    String own() {
        return store.getString("own", "{}");
    }

    String shelf() throws JSONException {
        return new JSONObject().put("shelf", new JSONObject(store.getString("shelf", "{}"))).put("order", new JSONArray(store.getString("order", "[]"))).put("hidden", new JSONArray(store.getString("hidden", "[]"))).put("own", new JSONObject(own())).put("sleep", bed()).put("hand", Hand.on()).put("front", front(app)).toString();
    }

    /** Whether the home key opens our own launcher instead of the one that came with the television. */
    void front(boolean on) {
        store.edit().putBoolean("front", on).apply();
    }

    static boolean front(Context app) {
        return app.getSharedPreferences("hub", Context.MODE_PRIVATE).getBoolean("front", false) && installed(app, LAUNCHER);
    }

    /** Only the hand of the person's permission can put a television to sleep. */
    void power() {
        if (Hand.sleep()) return;
        try {
            say(new JSONObject().put("op", "said").put("text", "لإيقاف التلفاز من هنا، فعل «التحكم داخل التطبيقات الأخرى» من إعداداته"));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
