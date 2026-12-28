package com.ahmedelbehiry.infinitystudio;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.ahmedelbehiry.infinitystudio.stage.Stage;
import com.ahmedelbehiry.renew.Shop;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One window with the page of the app in it. The page is inside the app; it can open no other page. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "svg", "image/svg+xml", "webp", "image/webp", "woff2", "font/woff2");
    private static final String STEPS = "https://github.com/Ahmedelbehiry10/azure-iptv-studio/blob/design/royal-gold/cloud/README.md";
    private static final int ASK_DEVICES = 1, PICK = 2, ASK_NEWS = 3, ASK_EAR = 4, GIFT = 5, ASK_STORE = 6;
    private static final String PRESSED = "com.ahmedelbehiry.infinitystudio.PRESSED";

    private final ExecutorService work = Executors.newFixedThreadPool(4);
    /** On a television, until the page stands. */
    private Opening opening;
    private FrameLayout frame;
    private WebView page;
    /** What a television shows: views of Android, which the page behind tells what to show. */
    private Stage stage;
    private Accounts accounts;
    private Library library;
    private Player player;
    private Studio studio;
    private Tv tv;
    private Cloud cloud;
    private Voice voice;
    private Saves saves;
    /** What waits until the person has allowed the microphone. */
    private Runnable listening;
    /** Hands the film of an evening to the page, on this phone only. */
    private volatile Relay near;
    private int turn;
    /** On a television the phones of the person come in here, and on a phone the televisions are reached from here. */
    private boolean big, writing;
    private long pressed;
    private Hub hub;
    private Far far;
    private JavaScriptReplyProxy line;
    private String link = "";
    private PermissionRequest asked;
    private ValueCallback<Uri[]> picking;
    private Insets edges = Insets.NONE;
    private boolean bars = true;
    /** The film as the page last told of it: whether the small window may open by itself, and what its keys do. */
    private JSONObject film = new JSONObject();
    private boolean small, shown;
    private double loud = -1;
    /** A film fills the screen, and the page shows its sound itself. */
    private boolean loudKeys;
    private final BroadcastReceiver keys = new BroadcastReceiver() {
        @Override
        public void onReceive(Context from, Intent what) {
            if (TvService.STOP.equals(what.getAction())) {
                quit();
                tell("tv-refused", "stopped");
                return;
            }
            String key = what.getStringExtra("key");
            if (key != null) tell("act", key);
        }
    };

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        big = Hub.here(this);
        accounts = Accounts.of(this);
        cloud = new Cloud(this);
        voice = new Voice(this, this::tell);
        saves = Saves.of(this);
        saves.hear(list -> runOnUiThread(() -> tell("saves", list)));
        library = new Library(this, accounts);
        player = new Player(this, work, this::tell);
        studio = new Studio(this, this::tell);
        tv = new Tv(name -> {
            try (InputStream in = getAssets().open("tv/" + name)) {
                return all(in);
            }
        }, (event, text) -> runOnUiThread(() -> {
            tell(event, text);
            if (!tv.on()) TvService.hide(this);
        }));
        frame.addView(player.stage);
        setContentView(frame);
        Shop shop = Shop.of(this);
        shop.ear(() -> runOnUiThread(() -> tell("renewal", shop.view().toString())));
        shop.rounds();
        if (big) {
            hub = Hub.of(this);
            hub.ear(new Hub.Ear() {
                @Override
                public void tell(String event, String text) {
                    MainActivity.this.tell(event, text);
                }

                @Override
                public boolean shown() {
                    return shown && line != null;
                }
            });
        } else {
            far = Far.of(this);
            far.ear(this::tell);
        }
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, all) -> {
            edges = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            writing = all.isVisible(WindowInsetsCompat.Type.ime());
            view.setPadding(0, 0, 0, big ? 0 : all.getInsets(WindowInsetsCompat.Type.ime()).bottom);
            tellEdges();
            return WindowInsetsCompat.CONSUMED;
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        small = !big && getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
        IntentFilter pressed = new IntentFilter(PRESSED);
        pressed.addAction(TvService.STOP);
        ContextCompat.registerReceiver(this, keys, pressed, ContextCompat.RECEIVER_NOT_EXPORTED);
        // Coming back from the list of recent apps brings the old invitation again. It was seen already.
        boolean seen = saved != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        link = seen ? "" : invitation(getIntent());
        if (big && !seen) begin(getIntent());
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            if (big) {
                stage = new Stage(this, library::small, text -> tell("stage", text));
                stage.setFocusable(true);
            }
            open();
            if (big) frame.addView(opening = new Opening(this), new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        } else {
            TextView old = new TextView(this);
            old.setText("حدث «Android System WebView» من متجر Google Play، ثم أعد فتح التطبيق");
            old.setTextColor(Color.WHITE);
            old.setTextSize(18);
            old.setPadding(60, 200, 60, 60);
            frame.addView(old);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void open() {
        line = null;
        // A page that starts again knows nothing of a film that still runs.
        voice.deaf();
        voice.hush();
        player.stop();
        quit();
        unshare();
        page = new WebView(this);
        // The film is behind the page, which leaves its own ground out while one runs.
        page.setBackgroundColor(Color.TRANSPARENT);
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebSettings set = page.getSettings();
        set.setJavaScriptEnabled(true);
        set.setDomStorageEnabled(true);
        set.setMediaPlaybackRequiresUserGesture(false);
        set.setAllowFileAccess(false);
        set.setAllowContentAccess(false);
        set.setGeolocationEnabled(false);
        set.setTextZoom(100);
        if (big) {
            // The page is laid out 960 wide on every television, whatever its box says of its dots.
            set.setUserAgentString(set.getUserAgentString() + " InfinityTV");
            set.setUseWideViewPort(true);
            set.setLoadWithOverviewMode(true);
            page.setVerticalScrollBarEnabled(false);
            page.setHorizontalScrollBarEnabled(false);
        }
        set.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        page.setWebViewClient(new Pages());
        page.setWebChromeClient(new Devices());
        WebViewCompat.addWebMessageListener(page, "InfinityShell", Collections.singleton("https://" + HOST), (view, message, origin, main, reply) -> {
            if (!main || message.getData() == null) return;
            line = reply;
            try {
                hear(new JSONObject(message.getData()), reply);
            } catch (JSONException ignored) {
                // Not a message of the page.
            }
        });
        frame.addView(page, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (stage != null) {
            // The page works out of sight. It is drawn only where a film of an evening comes through it.
            page.setTranslationX(100000);
            page.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            page.setFocusable(false);
            stage.rest();
            frame.removeView(stage);
            frame.addView(stage, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            stage.requestFocus();
        }
        page.loadUrl(HOME);
    }

    /* ---- what the page asks for ---- */

    private void hear(JSONObject ask, JavaScriptReplyProxy to) throws JSONException {
        JSONObject back = new JSONObject().put("id", ask.getInt("id"));
        switch (ask.getString("op")) {
            case "opened":
                if (opening != null) opening.leave();
                opening = null;
                break;
            case "stage":
                if (stage == null) {
                    fail(back, "op");
                    break;
                }
                if (ask.has("text")) stage.hear(ask.getString("text"));
                else if (ask.has("own")) {
                    stage.now(ask.getJSONObject("own"));
                    // The picture of a film that the page itself plays stands where the page is.
                    if (ask.getJSONObject("own").has("page")) page.setTranslationX(ask.getJSONObject("own").getBoolean("page") ? 0 : 100000);
                } else back.put("state", stage.state());
                break;
            case "ready":
                loudKeys = false;
                if (opening != null) opening.at(0.8f);
                back.put("link", link).put("small", small).put("begin", begin);
                link = begin = "";
                tellEdges();
                tellDusk(getResources().getConfiguration());
                break;
            case "edge":
                // Where the assistant's dot stands at the side, a finger that moves inwards is meant for it, and not for "back".
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    float one = getResources().getDisplayMetrics().density;
                    int x = Math.round((float) ask.optDouble("x", 0) * one), y = Math.round((float) ask.optDouble("y", 0) * one), w = Math.round((float) ask.optDouble("w", 0) * one), h = Math.round((float) ask.optDouble("h", 0) * one);
                    page.setSystemGestureExclusionRects(w > 0 && h > 0 ? List.of(new android.graphics.Rect(x, y, x + w, y + h)) : List.of());
                }
                break;
            case "card":
                work.execute(() -> {
                    try {
                        back.put("card", Room.card());
                    } catch (JSONException | RuntimeException e) {
                        fail(back, "none");
                    }
                    say(to, back);
                });
                return;
            case "signal":
                work.execute(() -> {
                    try {
                        Room.Answer a = Room.signal(this, ask.getString("base"), ask.getString("seat"), ask.getString("body"), ask.optInt("ms", 9000));
                        back.put("status", a.status).put("text", a.text);
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, "line");
                    }
                    say(to, back);
                });
                return;
            case "code":
                work.execute(() -> {
                    try {
                        back.put("text", Room.code(ask.getString("gray"), ask.getInt("width"), ask.getInt("height")));
                    } catch (JSONException | RuntimeException e) {
                        fail(back, "code");
                    }
                    say(to, back);
                });
                return;
            case "paste":
                back.put("text", clipboard());
                break;
            case "awake":
                if (ask.optBoolean("on")) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                break;
            case "turn":
                if (!big) setRequestedOrientation(ask.optBoolean("lying") ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ask.optBoolean("up") ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                break;
            case "loud-keys":
                loudKeys = !big && ask.optBoolean("on");
                break;
            case "bars":
                bars = ask.optBoolean("on", true);
                showBars(ask.optBoolean("pale"));
                break;
            case "float":
                film = ask;
                dressWindow();
                break;
            case "shrink":
                back.put("ok", shrink());
                break;
            case "accounts":
                back.put("list", accounts.shown());
                break;
            case "join":
                work.execute(() -> {
                    try {
                        back.put("account", accounts.join(ask));
                    } catch (Accounts.Refused e) {
                        fail(back, e.getMessage());
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, "line");
                    }
                    say(to, back);
                });
                return;
            case "part":
                try {
                    accounts.part(ask.getString("account"));
                } catch (IOException e) {
                    fail(back, "keep");
                }
                break;
            case "play":
                try {
                    play(ask, "");
                } catch (IOException e) {
                    fail(back, "address");
                }
                break;
            case "film":
                player.act(ask);
                break;
            case "tvs":
                work.execute(() -> {
                    try {
                        back.put("list", tv.find());
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, "line");
                    }
                    say(to, back);
                });
                return;
            case "tv":
                try {
                    play(ask, ask.getString("tv"));
                } catch (IOException e) {
                    fail(back, "address");
                }
                break;
            case "tv-do":
                tv.act(ask.getString("cmd"), ask.optDouble("v", 0));
                break;
            case "tv-stop":
                quit();
                break;
            case "mind":
                work.execute(() -> {
                    try {
                        Mind mind = new Mind(this);
                        if (ask.has("key")) mind.save(ask.getString("key"));
                        back.put("key", mind.key());
                    } catch (IOException | JSONException e) {
                        fail(back, "key");
                    }
                    say(to, back);
                });
                return;
            case "listen": {
                String tongue = ask.optString("tongue").matches("[a-z]{2}-[A-Z]{2}") ? ask.getString("tongue") : "ar-EG";
                JSONArray said = ask.optJSONArray("names");
                ArrayList<String> names = new ArrayList<>();
                for (int i = 0; said != null && i < Math.min(said.length(), 90); i++) names.add(said.optString(i));
                Runnable go = () -> voice.listen(tongue, names, (text, why) -> {
                    try {
                        back.put("text", text).put("why", why);
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                    say(to, back);
                });
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) go.run();
                else {
                    listening = go;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_EAR);
                }
                return;
            }
            case "deaf":
                listening = null;
                voice.deaf();
                break;
            case "speak":
                voice.speak(ask.getString("text"), ask.optString("tongue").matches("[a-z]{2}-[A-Z]{2}") ? ask.getString("tongue") : "ar-EG", ask.optBoolean("man"), () -> say(to, back));
                return;
            case "hush":
                voice.hush();
                break;
            case "save":
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && hasWindowFocus()) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NEWS);
                work.execute(() -> {
                    try {
                        saves.add(ask);
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, "address");
                    }
                    say(to, back);
                });
                return;
            case "save-offers":
                work.execute(() -> {
                    try {
                        back.put("offers", saves.offers(ask));
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, "line");
                    }
                    say(to, back);
                });
                return;
            case "saves":
                back.put("list", saves.shown());
                break;
            case "save-do":
                if (android.os.Build.VERSION.SDK_INT < 29 && "move".equals(ask.optString("cmd")) && checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE}, ASK_STORE);
                    fail(back, "permission");
                    break;
                }
                work.execute(() -> {
                    try {
                        saves.act(ask.getString("save"), ask.getString("cmd"));
                    } catch (JSONException | RuntimeException e) {
                        fail(back, "gone");
                    }
                    say(to, back);
                });
                return;
            case "mirror":
                back.put("ok", mirror());
                break;
            case "cloud":
                work.execute(() -> {
                    try {
                        String cmd = ask.getString("cmd");
                        if ("forget".equals(cmd)) cloud.forget();
                        back.put("cloud", "save".equals(cmd) ? cloud.save(ask.getString("address"), ask.optString("key")) : "open".equals(cmd) ? cloud.open() : cloud.state());
                    } catch (IOException | JSONException | RuntimeException e) {
                        fail(back, Cloud.word(e));
                    }
                    say(to, back);
                });
                return;
            case "share-film": {
                player.stop();
                quit();
                int mine = ++turn;
                List<String> ways;
                Map<String, String> headers = new HashMap<>();
                try {
                    ways = ways(ask, headers);
                } catch (IOException e) {
                    fail(back, "gone");
                    break;
                }
                // The page could not take this film apart, so the player of the app does it.
                studio.stop();
                if (ask.has("studio")) {
                    synchronized (this) {
                        if (near != null) near.close();
                        near = null;
                    }
                    studio.play(ask.getString("studio"), ways, headers, accounts.hosts(), ask.optBoolean("live"), ask.optDouble("at", 0));
                    back.put("url", "studio/" + ask.getString("studio").replaceAll("[^0-9a-z]", ""));
                    break;
                }
                work.execute(() -> {
                    try {
                        Relay.Source found = Relay.find(ways, ask.optBoolean("live"), headers, accounts.hosts());
                        synchronized (this) {
                            // Another film was chosen while this one was looked for.
                            if (mine != turn) throw new IOException("other");
                            if (near == null) {
                                java.net.InetAddress here = java.net.InetAddress.getByName("127.0.0.1");
                                near = new Relay(here, here.getHostAddress(), null);
                                near.front = "https://" + HOST + "/near";
                            }
                            back.put("url", near.film(found)).put("mime", found.mime);
                        }
                    } catch (IOException | JSONException | RuntimeException e) {
                        String m = String.valueOf(e.getMessage());
                        fail(back, m.matches("gone|refused|server|other") ? m : "line");
                    }
                    say(to, back);
                });
                return;
            }
            case "studio":
                if ("track".equals(ask.getString("cmd"))) studio.choose(ask.getString("kind"), ask.getString("k"));
                else studio.act(ask.getString("cmd"), ask.optDouble("t", 0));
                break;
            case "share-stop":
                unshare();
                break;
            case "send":
                startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, ask.getString("text")), null));
                break;
            case "copy": {
                ClipboardManager board = getSystemService(ClipboardManager.class);
                if (board != null) board.setPrimaryClip(ClipData.newPlainText("Infinity Studio", ask.getString("text")));
                break;
            }
            case "follow":
            case "remind":
                if ("follow".equals(ask.getString("op"))) Follow.keep(this, ask.getJSONArray("list"));
                else Remind.keep(this, ask.getJSONArray("list"));
                if (ask.getJSONArray("list").length() > 0 && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && hasWindowFocus()) requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, ASK_NEWS);
                break;
            case "web":
                if (Library.known(ask.getString("url")) || "https://aistudio.google.com/apikey".equals(ask.getString("url")) || ask.getString("url").matches("https://(www\\.imdb\\.com/title|www\\.tvmaze\\.com/shows)/.*")) try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(ask.getString("url"))));
                } catch (android.content.ActivityNotFoundException none) {
                    fail(back, "none");
                }
                break;
            case "steps":
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(STEPS)));
                } catch (android.content.ActivityNotFoundException none) {
                    fail(back, "none");
                }
                break;
            case "stop":
                player.stop();
                break;
            case "place":
                place(ask);
                break;
            case "level":
                back.put("v", level(ask.getString("kind"), ask.optDouble("by")));
                break;
            case "box":
                String wish = ask.optString("cmd");
                if (wish.equals("clean")) page.clearCache(true);
                work.execute(() -> {
                    try {
                        if (wish.equals("clean")) library.clean();
                        back.put("box", wish.equals("speed") ? Box.speed(this) : Box.state(this));
                    } catch (JSONException | RuntimeException e) {
                        fail(back, "none");
                    }
                    say(to, back);
                });
                return;
            case "hub":
                if (!big) {
                    fail(back, "op");
                    break;
                }
                work.execute(() -> {
                    try {
                        back.put("hub", ask.has("pairing") ? hub.open(ask.getBoolean("pairing")) : hub.state());
                        if (!ask.has("pairing")) {
                            if (hub.known()) runOnUiThread(() -> HubService.show(this));
                            hub.ready();
                        }
                    } catch (JSONException | RuntimeException e) {
                        fail(back, "line");
                    }
                    say(to, back);
                });
                return;
            case "renewal":
                switch (ask.optString("cmd")) {
                    case "take":
                        Shop.of(this).take();
                        break;
                    case "check":
                        Shop.of(this).check(true, heard -> runOnUiThread(() -> {
                            try {
                                back.put("heard", heard).put("renewal", Shop.of(this).view());
                            } catch (JSONException impossible) {
                                throw new IllegalStateException(impossible);
                            }
                            say(to, back);
                        }));
                        return;
                    default:
                }
                back.put("renewal", Shop.of(this).view());
                break;
            case "hub-say":
                if (big) hub.say(ask.getString("text"));
                break;
            case "hub-part":
                if (big) hub.part(ask.getString("phone"));
                break;
            case "hub-name":
                if (big) hub.rename(ask.getString("name"));
                break;
            case "apps":
                back.put("list", big ? hub.apps() : new org.json.JSONArray());
                break;
            case "launch":
                if (big && !hub.launch(ask.getString("app"))) fail(back, "none");
                break;
            case "order":
                if (big) hub.order(ask.getJSONArray("list"));
                if (big && ask.optJSONArray("hidden") != null) hub.hidden(ask.getJSONArray("hidden"));
                break;
            case "shelf":
                if (big) hub.shelf(ask.getString("text"));
                break;
            case "home-own":
                if (big && ask.has("text")) {
                    // What comes out of a safe copy is what the person wants now, whatever was chosen since.
                    hub.own(new JSONObject(ask.getString("text")).put("at", System.currentTimeMillis()).toString());
                }
                back.put("text", big ? hub.own() : "");
                break;
            case "door":
                if (big) hub.door(ask.getString("cmd"));
                break;
            case "rest":
                if (big && Hand.on()) hub.sleep(ask.getInt("m"));
                else fail(back, "none");
                break;
            case "power":
                if (big) hub.power();
                break;
            case "apps-page":
            case "hand":
                try {
                    startActivity(new Intent("hand".equals(ask.getString("op")) ? android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS : android.provider.Settings.ACTION_SETTINGS));
                } catch (android.content.ActivityNotFoundException none) {
                    fail(back, "none");
                }
                break;
            case "type-here":
                if (stage != null) break;
                page.requestFocus();
                page.postDelayed(() -> getSystemService(android.view.inputmethod.InputMethodManager.class).showSoftInput(page, 0), 60);
                break;
            case "homes":
            case "home-pair":
            case "home-give":
                if (big) {
                    fail(back, "op");
                    break;
                }
                work.execute(() -> {
                    try {
                        if ("homes".equals(ask.getString("op"))) back.put("list", far.homes(ask.optBoolean("look")));
                        else if ("home-pair".equals(ask.getString("op"))) back.put("home", far.pair(ask));
                        else back.put("ids", far.give(ask.getJSONArray("what")).getJSONObject("ids"));
                    } catch (IOException | JSONException | RuntimeException e) {
                        String m = String.valueOf(e.getMessage());
                        fail(back, m.matches("code|busy|shut|address|gone|none") ? m : "line");
                    }
                    say(to, back);
                });
                return;
            case "gift":
                if (big) {
                    fail(back, "op");
                    break;
                }
                if ("pick".equals(ask.optString("cmd"))) {
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), GIFT);
                    } catch (android.content.ActivityNotFoundException none) {
                        fail(back, "none");
                    }
                    break;
                }
                work.execute(() -> {
                    try {
                        Gift gift = Gift.of(this);
                        String cmd = ask.optString("cmd");
                        if ("open".equals(cmd)) gift.open();
                        else if ("close".equals(cmd)) gift.close();
                        else if ("send".equals(cmd)) far.tell(gift.letter().toString());
                        back.put("gift", gift.state());
                    } catch (IOException | JSONException | RuntimeException e) {
                        String why = String.valueOf(e.getMessage());
                        fail(back, why.matches("net|none") ? why : "line");
                    }
                    say(to, back);
                });
                return;
            case "home-open":
                if (!big) far.open(ask.getString("home"));
                break;
            case "home-keys":
                remote = !big && ask.optBoolean("on");
                break;
            case "home-close":
                if (!big) far.close();
                break;
            case "home-part":
                if (!big) far.part(ask.getString("home"));
                break;
            case "home-tell":
                if (!big) far.tell(ask.getString("text"));
                break;
            case "buzz": {
                String k = ask.optString("k");
                page.performHapticFeedback("no".equals(k) ? Build.VERSION.SDK_INT >= 30 ? android.view.HapticFeedbackConstants.REJECT : android.view.HapticFeedbackConstants.LONG_PRESS : "done".equals(k) ? Build.VERSION.SDK_INT >= 30 ? android.view.HapticFeedbackConstants.CONFIRM : android.view.HapticFeedbackConstants.VIRTUAL_KEY : android.view.HapticFeedbackConstants.CLOCK_TICK);
                break;
            }
            case "leave":
                moveTaskToBack(true);
                break;
            default:
                fail(back, "op");
        }
        say(to, back);
    }

    /* ---- the film of the subscription, which the phone plays under the page ---- */

    /** Where the film of a question may be found, and what its server wants to hear. */
    private List<String> ways(JSONObject ask, Map<String, String> headers) throws JSONException, IOException {
        JSONObject account = accounts.find(ask.getString("account"));
        if (account == null) throw new IOException("gone");
        String agent = ask.optString("ua"), from = ask.optString("rf"), own = ask.optString("u");
        if (!agent.isEmpty()) headers.put("User-Agent", agent.replaceAll("[^\\x20-\\x7e]", ""));
        if (!from.isEmpty()) headers.put("Referer", from.replaceAll("[^\\x21-\\x7e]", ""));
        List<String> ways = new ArrayList<>();
        if ("xtream".equals(account.getString("kind"))) ways.addAll(Accounts.film(account, ask.getString("type"), ask.getString("i"), ask.optString("e")));
        if (!own.isEmpty()) ways.add(Net.address(null, own).toString());
        if (ways.isEmpty()) throw new IOException("address");
        return ways;
    }

    /** With the number of a television the film goes there, and this phone lets go of it: many subscriptions allow one line. */
    private void play(JSONObject ask, String screen) throws JSONException, IOException {
        Map<String, String> headers = new HashMap<>();
        // A film that lies on the phone needs neither the internet nor the line of the subscription.
        String here = screen.isEmpty() ? saves.place(ask.optString("save")) : "";
        List<String> ways = here.isEmpty() ? ways(ask, headers) : List.of(here);
        if (screen.isEmpty()) {
            quit();
            player.play(ask, ways, headers, accounts.hosts());
            Saves.watched = here.isEmpty();
            return;
        }
        player.stop();
        String title = ask.optString("title", "Infinity Studio");
        Saves.watched = true;
        TvService.show(this, title.substring(0, Math.min(200, title.length())));
        tv.play(screen, ask.getString("token"), title, ask.optBoolean("live"), Math.max(0, ask.optDouble("at", 0)), Math.max(0, ask.optDouble("whole", 0)), ways, headers, accounts.hosts());
    }

    private synchronized void unshare() {
        studio.stop();
        turn++;
        if (near != null) near.close();
        near = null;
    }

    private void quit() {
        Saves.watched = false;
        tv.stop();
        TvService.hide(this);
    }

    /** The page of the phone that shows its whole screen on a television. Every maker puts it somewhere else. */
    private boolean mirror() {
        for (String page : new String[]{"com.samsung.wfd.LAUNCH_WFD_PICKER_DLG", android.provider.Settings.ACTION_CAST_SETTINGS, "android.settings.WIFI_DISPLAY_SETTINGS"}) try {
            startActivity(new Intent(page));
            return true;
        } catch (android.content.ActivityNotFoundException | SecurityException other) {
            // The next one.
        }
        return false;
    }

    /** The keys of a television, by the names that the page and the phones of the person have for them. */
    private static final Map<Integer, String> NAMES = new HashMap<>();

    static {
        int[] codes = {19, 20, 21, 22, 23, 66, 160, 96, 4, 111, 97, 82, 126, 127, 85, 90, 89, 87, 88, 166, 167, 86};
        String[] names = {"up", "down", "left", "right", "ok", "ok", "ok", "ok", "back", "back", "back", "menu", "play", "pause", "toggle", "forward", "rewind", "next", "previous", "channel_up", "channel_down", "pause"};
        for (int i = 0; i < codes.length; i++) NAMES.put(codes[i], names[i]);
        for (int i = 0; i < 10; i++) {
            NAMES.put(android.view.KeyEvent.KEYCODE_0 + i, String.valueOf(i));
            NAMES.put(android.view.KeyEvent.KEYCODE_NUMPAD_0 + i, String.valueOf(i));
        }
    }

    /** Every key goes to the page by its name, the same way as one from a phone. The letters of a keyboard stay what they are. */
    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent press) {
        String name = big && line != null && !writing ? NAMES.get(press.getKeyCode()) : null;
        if (big && press.getAction() == android.view.KeyEvent.ACTION_DOWN) hub.awake();
        if (name == null) return super.dispatchKeyEvent(press);
        if (stage != null && stage.writes()) {
            // The keyboard is away: the way back leaves the line, and every other key is for it.
            if (!"back".equals(name)) return super.dispatchKeyEvent(press);
            if (press.getAction() == android.view.KeyEvent.ACTION_DOWN) stage.unwrite();
            return true;
        }
        if ("ok".equals(name)) {
            // Held down it is another key, so it counts when it is let go.
            if (press.getAction() == android.view.KeyEvent.ACTION_DOWN) {
                if (press.getRepeatCount() == 0) pressed = press.getEventTime();
                else if (pressed > 0 && press.getEventTime() - pressed > 560) {
                    pressed = 0;
                    key("hold");
                }
            } else if (pressed > 0) {
                pressed = 0;
                key("ok");
            }
            return true;
        }
        boolean arrow = name.matches("up|down|left|right");
        if (press.getAction() != android.view.KeyEvent.ACTION_DOWN) {
            if (arrow && stage != null) stage.free();
            return true;
        }
        if (arrow && press.getRepeatCount() > 0 && stage != null && stage.hold(name)) return true;
        boolean way = name.matches("up|down|left|right|forward|rewind|channel_up|channel_down");
        // A box may send forty of them in a second. The page takes ten, and the views take what the eye can follow.
        if (press.getRepeatCount() > 0 && (!way || press.getEventTime() - pressed < (stage != null && stage.up() ? 72 : 95))) return true;
        pressed = way ? press.getEventTime() : 0;
        // A key that is held says so: a slow page then leaves out what it cannot draw.
        key(press.getRepeatCount() > 0 && arrow ? name + "+" : name);
        return true;
    }

    /** The arrows move the light at once, here. All the rest is for the page. */
    private void key(String name) {
        if (stage == null || !stage.key(name)) tell("key", name);
    }

    /** The keys at the side of the phone turn the television up and down while it has the film. */
    @Override
    public boolean onKeyDown(int key, android.view.KeyEvent press) {
        if (remote && (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN)) {
            tell("home-vol", key == android.view.KeyEvent.KEYCODE_VOLUME_UP ? "1" : "-1");
            return true;
        }
        if (tv.on() && (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN)) {
            tv.act("louder", key == android.view.KeyEvent.KEYCODE_VOLUME_UP ? 5 : -5);
            return true;
        }
        if (loudKeys && (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN)) {
            tell("loud", key == android.view.KeyEvent.KEYCODE_VOLUME_UP ? "1" : "-1");
            return true;
        }
        return super.onKeyDown(key, press);
    }

    @Override
    public boolean onKeyUp(int key, android.view.KeyEvent press) {
        return (remote || tv.on() || loudKeys) && (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN) || super.onKeyUp(key, press);
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (stage != null && level >= TRIM_MEMORY_RUNNING_LOW) stage.small();
    }

    private static byte[] all(InputStream in) throws IOException {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        return out.toByteArray();
    }

    /** The part of the page that the film shows through. Without a size it is all of it. */
    private void place(JSONObject at) {
        float one = big && frame.getWidth() > 0 ? frame.getWidth() / 960f : getResources().getDisplayMetrics().density;
        FrameLayout.LayoutParams all = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        if (at.optDouble("w", 0) > 0) {
            all = new FrameLayout.LayoutParams((int) Math.round(at.optDouble("w") * one), (int) Math.round(at.optDouble("h") * one), Gravity.TOP | Gravity.LEFT);
            all.leftMargin = (int) Math.round(at.optDouble("x") * one);
            all.topMargin = (int) Math.round(at.optDouble("y") * one);
        }
        player.stage.setLayoutParams(all);
        String ground = at.optString("ground");
        if (ground.matches("#[0-9a-fA-F]{6}")) frame.setBackgroundColor(Color.parseColor(ground));
    }

    /** The light of the window or the sound of the film, up or down by a part of the whole. Tells where it stands. */
    private double level(String kind, double by) {
        if ("sound".equals(kind)) {
            AudioManager sound = getSystemService(AudioManager.class);
            // Behind a sound bar or an amplifier the volume is not this device's.
            if (sound.isVolumeFixed()) return -1;
            int most = sound.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            loud = Math.max(0, Math.min(1, (loud < 0 || Math.round(loud * most) != sound.getStreamVolume(AudioManager.STREAM_MUSIC) ? sound.getStreamVolume(AudioManager.STREAM_MUSIC) / (double) most : loud) + by));
            if (by != 0) sound.setStreamVolume(AudioManager.STREAM_MUSIC, (int) Math.round(loud * most), 0);
            return loud;
        }
        WindowManager.LayoutParams now = getWindow().getAttributes();
        float light = now.screenBrightness;
        if (light < 0) try {
            light = android.provider.Settings.System.getInt(getContentResolver(), android.provider.Settings.System.SCREEN_BRIGHTNESS) / 255f;
        } catch (android.provider.Settings.SettingNotFoundException unknown) {
            light = 0.5f;
        }
        now.screenBrightness = (float) Math.max(0.02, Math.min(1, light + by));
        getWindow().setAttributes(now);
        return now.screenBrightness;
    }

    private static void fail(JSONObject back, String why) {
        try {
            back.put("error", why);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void say(JavaScriptReplyProxy to, JSONObject what) {
        runOnUiThread(() -> {
            if (!isDestroyed()) to.postMessage(what.toString());
        });
    }

    private void tell(String event, String text) {
        if (line == null) return;
        try {
            say(line, new JSONObject().put("event", event).put("text", text));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void tellEdges() {
        float one = getResources().getDisplayMetrics().density;
        tell("edges", Math.round(edges.top / one) + " " + Math.round(edges.bottom / one));
    }

    /** Whether the phone itself is dark now, for a look that follows it. */
    private void tellDusk(android.content.res.Configuration now) {
        tell("dusk", (now.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES ? "1" : "0");
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration now) {
        super.onConfigurationChanged(now);
        tellDusk(now);
    }

    private void showBars(boolean pale) {
        WindowInsetsControllerCompat all = WindowCompat.getInsetsController(getWindow(), frame);
        all.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        all.setAppearanceLightStatusBars(pale);
        all.setAppearanceLightNavigationBars(pale);
        if (bars) all.show(WindowInsetsCompat.Type.systemBars());
        else all.hide(WindowInsetsCompat.Type.systemBars());
    }

    /** Only when the person presses "paste". */
    private String clipboard() {
        ClipboardManager board = getSystemService(ClipboardManager.class);
        ClipData clip = board == null ? null : board.getPrimaryClip();
        CharSequence text = clip == null || clip.getItemCount() == 0 ? null : clip.getItemAt(0).coerceToText(this);
        return text == null ? "" : text.subSequence(0, Math.min(4000, text.length())).toString();
    }

    /* ---- the small window over other apps ---- */

    @Override
    protected void onStart() {
        super.onStart();
        shown = true;
        Shop.of(this).shown(true);
        Shop.of(this).check(false, null);
        // The phones see the page again, and no longer the other app.
        if (big && hub.known()) tell("far", "{\"op\":\"hello\"}");
    }

    @Override
    protected void onStop() {
        shown = false;
        Shop.of(this).shown(false);
        if (big) hub.away();
        // Nobody sees the film any more: no small window took it over.
        if (!player.room) player.pause();
        super.onStop();
    }

    private PictureInPictureParams window() {
        // Android takes no window that is narrower or wider than this.
        double shape = Math.min(2.35, Math.max(0.43, film.optDouble("w", 16) / Math.max(1, film.optDouble("h", 9))));
        PictureInPictureParams.Builder made = new PictureInPictureParams.Builder().setAspectRatio(new Rational((int) Math.round(shape * 1000), 1000));
        List<RemoteAction> all = new ArrayList<>();
        boolean playing = film.optBoolean("playing");
        all.add(key("play", 1, playing ? R.drawable.pause : R.drawable.play, playing ? "إيقاف" : "تشغيل"));
        String mic = film.optString("mic");
        if (!mic.isEmpty()) all.add(key("mic", 2, "on".equals(mic) ? R.drawable.mic : R.drawable.mic_off, "on".equals(mic) ? "إيقاف الميكروفون" : "تشغيل الميكروفون"));
        made.setActions(all);
        // A window of the phone that asks something is no reason to shrink.
        if (Build.VERSION.SDK_INT >= 31) made.setAutoEnterEnabled(leaves()).setSeamlessResizeEnabled(true);
        return made.build();
    }

    private boolean leaves() {
        return film.optBoolean("on") && asked == null && listening == null && picking == null;
    }

    private RemoteAction key(String name, int code, int icon, String title) {
        PendingIntent press = PendingIntent.getBroadcast(this, code, new Intent(PRESSED).setPackage(getPackageName()).putExtra("key", name), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new RemoteAction(Icon.createWithResource(this, icon), title, title, press);
    }

    private void dressWindow() {
        if (small) setPictureInPictureParams(window());
    }

    private boolean shrink() {
        if (!small || !film.optBoolean("can")) return false;
        try {
            return enterPictureInPictureMode(window());
        } catch (IllegalStateException refused) {
            return false;
        }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (Build.VERSION.SDK_INT < 31 && leaves()) shrink();
    }

    @Override
    public void onPictureInPictureModeChanged(boolean in, Configuration now) {
        super.onPictureInPictureModeChanged(in, now);
        // The window was opened to the full app, or it was shut.
        tell("float", in ? "on" : shown ? "off" : "closed");
        // The film and the page take the new size at once, also where the phone is slow to say it.
        frame.requestLayout();
        player.stage.requestLayout();
        frame.postInvalidateOnAnimation();
    }

    /* ---- an invitation that another app hands over ---- */

    private static String invitation(Intent from) {
        if (from == null) return "";
        String text = null;
        Uri to = from.getData();
        if (Intent.ACTION_SEND.equals(from.getAction())) text = from.getStringExtra(Intent.EXTRA_TEXT);
        else if (Intent.ACTION_VIEW.equals(from.getAction()) && to != null && to.isHierarchical() && "infinity-studio".equals(to.getScheme())) text = to.getQueryParameter("link");
        return text == null ? "" : text.substring(0, Math.min(4000, text.length()));
    }

    @Override
    protected void onNewIntent(Intent from) {
        super.onNewIntent(from);
        String text = invitation(from);
        if (big && line != null && from.getStringExtra("go") != null) {
            tell("begin", from.getStringExtra("go"));
            return;
        }
        if (text.isEmpty()) return;
        if (line != null) tell("link", text);
        else link = text;
    }

    private String begin = "";
    /** The page of the remote is open, so the keys at the side of the phone are those of the television. */
    private boolean remote;

    /** The first screen of the television says which of the begun films goes on. The page looks for it among its own. */
    private void begin(Intent from) {
        String go = from == null ? null : from.getStringExtra("go");
        begin = go == null ? "" : go.substring(0, Math.min(400, go.length()));
    }

    /* ---- back ---- */

    private void goBack() {
        if (line != null) tell(big ? "key" : "back", big ? "back" : "");
        else moveTaskToBack(true);
    }

    @Override
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        goBack();
    }

    /* ---- the page, and nothing but the page ---- */

    private final class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest to) {
            return !HOME.equals(to.getUrl().toString());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest from) {
            Uri url = from.getUrl();
            String path = url.getPath();
            if ("https".equals(url.getScheme()) && HOST.equals(url.getHost()) && path != null && path.matches("/(?:party/(?:scenes/)?|shared/|desktop/|node/)?[a-z0-9-]+\\.[a-z0-9]+")) {
                String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
                if (type != null) try {
                    return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", Map.of("Cache-Control", "no-cache", "X-Content-Type-Options", "nosniff"), getAssets().open("www" + path));
                } catch (IOException missing) {
                    // Answered below.
                }
            }
            if ("https".equals(url.getScheme()) && HOST.equals(url.getHost())) {
                Relay film = near;
                if (film != null && path != null && path.startsWith("/near/")) return part(film, path.substring(5), from.getRequestHeaders());
                if (path != null && path.startsWith("/studio/") && studio.on()) return new WebResourceResponse("application/octet-stream", null, 200, "OK", Map.of("Cache-Control", "no-store"), studio.read());
                WebResourceResponse of = library.answer(url);
                if (of != null) return of;
            }
            if ("blob".equals(url.getScheme()) || "data".equals(url.getScheme())) return null;
            // The assistant speaks with Google itself, with the person's own key. It is the only place on the internet that the page reaches.
            if ("https".equals(url.getScheme()) && "generativelanguage.googleapis.com".equals(url.getHost())) return null;
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail why) {
            // The phone took the memory of the page back: the app starts again instead of closing.
            frame.removeView(view);
            if (stage != null) stage.rest();
            view.destroy();
            open();
            return true;
        }
    }

    /** A part of the film of an evening. For the page it comes from the app itself, so that it may be sent on. */
    private static WebResourceResponse part(Relay film, String path, Map<String, String> asked) {
        HttpURLConnection line = null;
        try {
            line = (HttpURLConnection) new java.net.URL(film.base + path).openConnection();
            line.setConnectTimeout(5000);
            line.setReadTimeout(30000);
            line.setRequestProperty("Accept-Encoding", "identity");
            String range = "";
            for (Map.Entry<String, String> h : asked.entrySet()) if ("range".equalsIgnoreCase(h.getKey())) range = h.getValue();
            if (!range.isEmpty()) line.setRequestProperty("Range", range);
            int status = line.getResponseCode();
            if (status < 200 || status > 299) throw new IOException("part");
            Map<String, String> back = new HashMap<>(Map.of("Cache-Control", "no-store"));
            for (String k : new String[]{"Content-Length", "Content-Range", "Accept-Ranges"}) if (line.getHeaderField(k) != null) back.put(k, line.getHeaderField(k));
            HttpURLConnection open = line;
            boolean cut = status == 206;
            java.io.InputStream in = new java.io.FilterInputStream(line.getInputStream()) {
                private boolean begun;

                @Override
                public int available() {
                    return 0;
                }

                /** The server has begun at the right place already, and the page's engine wants to go there once more. */
                @Override
                public long skip(long n) throws IOException {
                    return cut && !begun ? n : super.skip(n);
                }

                @Override
                public int read() throws IOException {
                    begun = true;
                    return super.read();
                }

                @Override
                public int read(byte[] b, int at, int n) throws IOException {
                    begun = true;
                    return super.read(b, at, n);
                }

                @Override
                public void close() {
                    open.disconnect();
                }
            };
            return new WebResourceResponse(String.valueOf(line.getContentType()).split(";")[0], null, status, cut ? "Partial Content" : "OK", back, in);
        } catch (IOException | RuntimeException gone) {
            if (line != null) line.disconnect();
            return new WebResourceResponse("text/plain", "utf-8", 502, "Gone", Map.of(), new ByteArrayInputStream(new byte[0]));
        }
    }

    /* ---- the microphone, the camera and the pictures, each after the person agrees ---- */

    private final class Devices extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int part) {
            if (opening != null) opening.at(part * 0.006f);
        }

        @Override
        public void onPermissionRequest(PermissionRequest ask) {
            runOnUiThread(() -> {
                if (!HOST.equals(ask.getOrigin().getHost())) {
                    ask.deny();
                    return;
                }
                List<String> missing = new ArrayList<>();
                for (String what : ask.getResources()) {
                    String need = needs(what);
                    if (need != null && checkSelfPermission(need) != PackageManager.PERMISSION_GRANTED) missing.add(need);
                }
                if (missing.isEmpty()) {
                    grant(ask);
                    return;
                }
                if (asked != null) asked.deny();
                asked = ask;
                dressWindow();
                requestPermissions(missing.toArray(new String[0]), ASK_DEVICES);
            });
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest ask) {
            if (asked == ask) asked = null;
            dressWindow();
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams how) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            dressWindow();
            try {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
                return true;
            } catch (android.content.ActivityNotFoundException none) {
                picking = null;
                dressWindow();
                return false;
            }
        }
    }

    private static String needs(String what) {
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(what)) return Manifest.permission.RECORD_AUDIO;
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(what)) return Manifest.permission.CAMERA;
        return null;
    }

    /** Gives the page what the person allowed, and refuses what they did not. */
    private void grant(PermissionRequest ask) {
        List<String> given = new ArrayList<>();
        for (String what : ask.getResources()) {
            String need = needs(what);
            if (need != null && checkSelfPermission(need) == PackageManager.PERMISSION_GRANTED) given.add(what);
        }
        if (given.isEmpty()) ask.deny();
        else ask.grant(given.toArray(new String[0]));
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        dressWindow();
        if (code == ASK_EAR && listening != null) {
            Runnable go = listening;
            listening = null;
            go.run();
            return;
        }
        if (code != ASK_DEVICES) return;
        PermissionRequest ask = asked;
        asked = null;
        if (ask != null) grant(ask);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == GIFT && result == RESULT_OK && data != null && data.getData() != null) {
            Uri file = data.getData();
            work.execute(() -> {
                String why = "";
                try {
                    Gift.of(this).take(file);
                } catch (IOException | RuntimeException e) {
                    why = String.valueOf(e.getMessage()).matches("phone|full") ? e.getMessage() : "other";
                }
                tell("gift", why);
            });
            return;
        }
        if (code != PICK || picking == null) return;
        Uri one = result == RESULT_OK && data != null ? data.getData() : null;
        picking.onReceiveValue(one == null ? null : new Uri[]{one});
        picking = null;
        dressWindow();
    }

    @Override
    protected void onDestroy() {
        unregisterReceiver(keys);
        if (big) hub.ear(null);
        else far.ear(null);
        saves.hear(null);
        Shop.of(this).ear(null);
        voice.close();
        player.stop();
        quit();
        unshare();
        tv.close();
        library.close();
        if (stage != null) stage.close();
        work.shutdownNow();
        if (page != null) {
            frame.removeView(page);
            page.destroy();
        }
        super.onDestroy();
    }
}
