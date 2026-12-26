package com.ahmedelbehiry.infinitystudio;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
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

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One window with the page of the app in it. The page is inside the app; it can open no other page. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "svg", "image/svg+xml", "webp", "image/webp", "woff2", "font/woff2");
    private static final int ASK_DEVICES = 1, PICK = 2;

    private final ExecutorService work = Executors.newFixedThreadPool(4);
    private FrameLayout frame;
    private WebView page;
    private JavaScriptReplyProxy line;
    private String link = "";
    private PermissionRequest asked;
    private ValueCallback<Uri[]> picking;
    private Insets edges = Insets.NONE;
    private boolean bars = true;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(11, 8, 6));
        setContentView(frame);
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, all) -> {
            edges = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(0, 0, 0, all.getInsets(WindowInsetsCompat.Type.ime()).bottom);
            tellEdges();
            return WindowInsetsCompat.CONSUMED;
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        link = invitation(getIntent());
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) open();
        else {
            TextView old = new TextView(this);
            old.setText("حدّث «Android System WebView» من متجر بلاي، وافتح التطبيق تاني");
            old.setTextColor(Color.WHITE);
            old.setTextSize(18);
            old.setPadding(60, 200, 60, 60);
            frame.addView(old);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void open() {
        line = null;
        page = new WebView(this);
        page.setBackgroundColor(Color.rgb(11, 8, 6));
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
        page.loadUrl(HOME);
    }

    /* ---- what the page asks for ---- */

    private void hear(JSONObject ask, JavaScriptReplyProxy to) throws JSONException {
        JSONObject back = new JSONObject().put("id", ask.getInt("id"));
        switch (ask.getString("op")) {
            case "ready":
                back.put("link", link);
                link = "";
                tellEdges();
                break;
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
                setRequestedOrientation(ask.optBoolean("lying") ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                break;
            case "bars":
                bars = ask.optBoolean("on", true);
                showBars(ask.optBoolean("pale"));
                break;
            case "leave":
                moveTaskToBack(true);
                break;
            default:
                fail(back, "op");
        }
        say(to, back);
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

    /* ---- an invitation that another app hands over ---- */

    private static String invitation(Intent from) {
        if (from == null || !Intent.ACTION_SEND.equals(from.getAction())) return "";
        String text = from.getStringExtra(Intent.EXTRA_TEXT);
        return text == null ? "" : text.substring(0, Math.min(4000, text.length()));
    }

    @Override
    protected void onNewIntent(Intent from) {
        super.onNewIntent(from);
        String text = invitation(from);
        if (text.isEmpty()) return;
        if (line != null) tell("link", text);
        else link = text;
    }

    /* ---- back ---- */

    private void goBack() {
        if (line != null) tell("back", "");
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
            if ("https".equals(url.getScheme()) && HOST.equals(url.getHost()) && path != null && path.matches("/(?:party/(?:scenes/)?)?[a-z-]+\\.[a-z0-9]+")) {
                String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
                if (type != null) try {
                    return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", Map.of("Cache-Control", "no-cache", "X-Content-Type-Options", "nosniff"), getAssets().open("www" + path));
                } catch (IOException missing) {
                    // Answered below.
                }
            }
            if ("blob".equals(url.getScheme()) || "data".equals(url.getScheme())) return null;
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail why) {
            // The phone took the memory of the page back: the app starts again instead of closing.
            frame.removeView(view);
            view.destroy();
            open();
            return true;
        }
    }

    /* ---- the microphone, the camera and the pictures, each after the person agrees ---- */

    private final class Devices extends WebChromeClient {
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
                requestPermissions(missing.toArray(new String[0]), ASK_DEVICES);
            });
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest ask) {
            if (asked == ask) asked = null;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams how) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            try {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
                return true;
            } catch (android.content.ActivityNotFoundException none) {
                picking = null;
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
        PermissionRequest ask = asked;
        asked = null;
        if (code == ASK_DEVICES && ask != null) grant(ask);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK || picking == null) return;
        Uri one = result == RESULT_OK && data != null ? data.getData() : null;
        picking.onReceiveValue(one == null ? null : new Uri[]{one});
        picking = null;
    }

    @Override
    protected void onDestroy() {
        work.shutdownNow();
        if (page != null) {
            frame.removeView(page);
            page.destroy();
        }
        super.onDestroy();
    }
}
