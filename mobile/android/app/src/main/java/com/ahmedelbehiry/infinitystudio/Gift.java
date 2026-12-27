package com.ahmedelbehiry.infinitystudio;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Gives the app to a television over the home network: from a page that the browser of the television opens, or straight to the app that is there already.
 * The person hands over the file for televisions once. Without it the app gives itself, which works there too, but cannot press keys in other apps.
 * The files hold nothing of the person, so the page asks for no code. It is there only while its sheet is open.
 */
final class Gift implements Relay.Page {
    private static final String TV = "/tv.apk", OWN = "/phone.apk";
    private static Gift only;
    private final Context app;
    private final File kept, self;
    private Relay door;
    private InetAddress local;
    private int bits;

    static synchronized Gift of(Context any) {
        if (only == null) only = new Gift(any.getApplicationContext());
        return only;
    }

    private Gift(Context app) {
        this.app = app;
        kept = new File(app.getFilesDir(), "tv.apk");
        self = new File(app.getApplicationInfo().sourceDir);
    }

    /* ---- the file ---- */

    @SuppressWarnings("deprecation")
    private static int signs() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static Set<Signature> keys(PackageInfo of) {
        Signature[] all = Build.VERSION.SDK_INT >= 28 ? of.signingInfo == null ? null : of.signingInfo.getApkContentsSigners() : of.signatures;
        return all == null ? Collections.emptySet() : new HashSet<>(Arrays.asList(all));
    }

    /** What a file is, when it is this app for televisions with the same key. */
    private PackageInfo look(File file) throws IOException {
        PackageManager all = app.getPackageManager();
        PackageInfo it = all.getPackageArchiveInfo(file.getPath(), signs() | PackageManager.GET_SERVICES);
        if (it == null || !app.getPackageName().equals(it.packageName)) throw new IOException("other");
        try {
            Set<Signature> own = keys(all.getPackageInfo(app.getPackageName(), signs()));
            if (own.isEmpty() || !own.equals(keys(it))) throw new IOException("other");
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
        if (!forTv(it)) throw new IOException("phone");
        return it;
    }

    /** Only the file for televisions has the service that presses keys in other apps. */
    private static boolean forTv(PackageInfo it) {
        if (it.services != null) for (ServiceInfo one : it.services) if (Manifest.permission.BIND_ACCESSIBILITY_SERVICE.equals(one.permission)) return true;
        return false;
    }

    synchronized void take(Uri from) throws IOException {
        File next = new File(app.getFilesDir(), "tv.apk.new");
        try {
            try (InputStream in = app.getContentResolver().openInputStream(from); OutputStream out = new FileOutputStream(next)) {
                if (in == null) throw new IOException("other");
                byte[] part = new byte[131072];
                long sum = 0;
                for (int n; (n = in.read(part)) > 0; ) {
                    if ((sum += n) > 200L << 20) throw new IOException("other");
                    out.write(part, 0, n);
                }
            }
            look(next);
            if (!next.renameTo(kept)) throw new IOException("full");
        } finally {
            if (next.exists() && !next.delete()) next.deleteOnExit();
        }
    }

    private PackageInfo tv() {
        try {
            return kept.exists() ? look(kept) : null;
        } catch (IOException spoiled) {
            return null;
        }
    }

    static String version(Context app) {
        try {
            return String.valueOf(app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /* ---- the page ---- */

    synchronized JSONObject state() throws JSONException {
        PackageInfo it = tv();
        return new JSONObject().put("tv", it == null ? "" : it.versionName).put("own", version(app)).put("at", door == null ? "" : door.base.substring(7));
    }

    synchronized void open() throws IOException {
        close();
        InterfaceAddress best = null;
        for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!net.isUp() || net.isLoopback() || net.isPointToPoint()) continue;
            String name = net.getName();
            for (InterfaceAddress a : net.getInterfaceAddresses())
                if (a.getAddress() instanceof Inet4Address && a.getAddress().isSiteLocalAddress() && (best == null || name.startsWith("wlan") || name.startsWith("eth"))) best = a;
        }
        if (best == null) throw new IOException("net");
        local = best.getAddress();
        bits = best.getNetworkPrefixLength();
        door = new Relay(local, "", this);
    }

    synchronized void close() {
        if (door != null) door.close();
        door = null;
    }

    @Override
    public boolean serve(Relay.Ask ask, OutputStream out) throws IOException {
        Relay at;
        InetAddress mine;
        int wide;
        synchronized (this) {
            at = door;
            mine = local;
            wide = bits;
        }
        boolean head = "HEAD".equals(ask.method);
        if (at == null || !head && !"GET".equals(ask.method) || !ask.host.equals(at.base.substring(7)) || !Relay.near(InetAddress.getByName(ask.peer), mine, wide)) return false;
        String path = ask.path.replaceFirst("\\?.*$", "");
        if (TV.equals(path) || OWN.equals(path)) {
            File file = TV.equals(path) ? kept : self;
            if (!file.exists()) return false;
            Map<String, String> say = new LinkedHashMap<>();
            say.put("Content-Type", "application/vnd.android.package-archive");
            say.put("Content-Length", String.valueOf(file.length()));
            say.put("Content-Disposition", "attachment; filename=\"Infinity_Studio" + (TV.equals(path) ? "_TV" : "") + ".apk\"");
            Relay.head(out, 200, say);
            if (head) return true;
            try (InputStream in = new FileInputStream(file)) {
                byte[] part = new byte[65536];
                for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            }
            return true;
        }
        if (!"/".equals(path)) return false;
        boolean tv = tv() != null;
        String key = "display:inline-block;margin:.6em 0;padding:.7em 1.4em;border-radius:2em;background:#f0cf94;color:#1c1208;text-decoration:none;font-weight:bold", small = "color:#f0cf94";
        String page = "<!doctype html><html dir=rtl lang=ar><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><title>Infinity Studio</title><body style=\"background:#0b0806;color:#fff;font:26px/1.7 sans-serif;margin:5%\"><h1>Infinity Studio</h1>"
                + "<a autofocus style=\"" + key + "\" href=\"" + (tv ? TV : OWN) + "\">تنزيل التطبيق &middot; Download</a><p>بعد التنزيل، افتح الملف ووافق على التثبيت. لأجهزة أندرويد فقط.</p>"
                + (tv ? "<p>إذا رفض التلفاز تثبيته: <a style=\"" + small + "\" href=\"" + OWN + "\">نزل النسخة الأخرى</a>. لا يتحكم الهاتف فيها بالتطبيقات الأخرى.</p>" : "") + "</body></html>";
        Relay.say(out, 200, "text/html; charset=utf-8", page.getBytes(StandardCharsets.UTF_8), Map.of("X-Content-Type-Options", "nosniff"), head);
        return true;
    }

    /** What the app on the television needs to fetch the file by itself. It goes there over the locked line, with the mark of the file. */
    synchronized JSONObject letter() throws IOException, JSONException {
        PackageInfo it = tv();
        if (it == null) throw new IOException("none");
        if (door == null) open();
        return new JSONObject().put("op", "renew").put("port", Integer.parseInt(door.base.replaceFirst("^.*:", ""))).put("path", TV).put("size", kept.length()).put("mark", mark(kept)).put("version", it.versionName);
    }

    static String mark(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            MessageDigest sum = MessageDigest.getInstance("SHA-256");
            byte[] part = new byte[131072];
            for (int n; (n = in.read(part)) > 0; ) sum.update(part, 0, n);
            return hex(sum.digest());
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static String hex(byte[] of) {
        StringBuilder s = new StringBuilder();
        for (byte b : of) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }
}
