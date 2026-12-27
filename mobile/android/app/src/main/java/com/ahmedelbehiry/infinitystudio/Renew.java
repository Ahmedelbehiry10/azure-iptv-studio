package com.ahmedelbehiry.infinitystudio;

import android.Manifest;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;

/** Puts a newer file of this app on the television, from a phone that the person joined to it. Android asks the person on the screen, and takes only a file with the same key. */
public final class Renew extends BroadcastReceiver {
    private static final AtomicBoolean busy = new AtomicBoolean();

    /** Only the file for televisions may ask Android for this. */
    static boolean can(Context app) {
        try {
            PackageInfo me = app.getPackageManager().getPackageInfo(app.getPackageName(), PackageManager.GET_PERMISSIONS);
            return me.requestedPermissions != null && Arrays.asList(me.requestedPermissions).contains(Manifest.permission.REQUEST_INSTALL_PACKAGES);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private static void say(Context app, String state, int part) {
        try {
            Hub.of(app).say(new JSONObject().put("op", "renewed").put("state", state).put("part", part).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static void begin(Context app, String host, JSONObject x) {
        if (!can(app)) {
            say(app, "none", 0);
            return;
        }
        if (!busy.compareAndSet(false, true)) return;
        new Thread(() -> {
            try {
                bring(app, host, x);
            } catch (IOException | JSONException | RuntimeException e) {
                say(app, "line", 0);
            } finally {
                busy.set(false);
            }
        }, "renew").start();
    }

    private static void bring(Context app, String host, JSONObject x) throws IOException, JSONException {
        int port = x.getInt("port");
        long size = x.getLong("size");
        String path = x.getString("path"), mark = x.getString("mark");
        if (port < 1 || port > 65535 || size < 1 || size > 200L << 20 || !path.matches("/[\\w.-]{1,60}")) throw new IOException("letter");
        PackageInstaller shop = app.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo old : shop.getMySessions()) shop.abandonSession(old.getSessionId());
        PackageInstaller.SessionParams how = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        how.setAppPackageName(app.getPackageName());
        how.setSize(size);
        int id = shop.createSession(how);
        boolean sent = false;
        try (PackageInstaller.Session box = shop.openSession(id)) {
            HttpURLConnection line = (HttpURLConnection) new URL("http", host, port, path).openConnection();
            line.setInstanceFollowRedirects(false);
            line.setConnectTimeout(10000);
            line.setReadTimeout(20000);
            try {
                if (line.getResponseCode() != 200) throw new IOException("server");
                MessageDigest sum = MessageDigest.getInstance("SHA-256");
                long got = 0;
                try (InputStream in = line.getInputStream(); OutputStream out = box.openWrite("app", 0, size)) {
                    byte[] part = new byte[131072];
                    int told = -10;
                    for (int n; (n = in.read(part)) > 0; ) {
                        if ((got += n) > size) throw new IOException("size");
                        sum.update(part, 0, n);
                        out.write(part, 0, n);
                        int share = (int) (got * 100 / size);
                        if (share >= told + 10) say(app, "run", told = share);
                    }
                    box.fsync(out);
                }
                if (got != size || !MessageDigest.isEqual(Gift.hex(sum.digest()).getBytes(), mark.getBytes())) throw new IOException("mark");
            } catch (NoSuchAlgorithmException impossible) {
                throw new IllegalStateException(impossible);
            } finally {
                line.disconnect();
            }
            say(app, "ask", 100);
            Intent back = new Intent(app, Renew.class);
            box.commit(PendingIntent.getBroadcast(app, 12, back, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
            sent = true;
        } finally {
            if (!sent) shop.abandonSession(id);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context from, Intent what) {
        int state = what.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (state == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = what.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) try {
                from.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (RuntimeException none) {
                // This television has no page for it.
            }
            say(from.getApplicationContext(), "refused", 0);
        } else if (state != PackageInstaller.STATUS_SUCCESS) say(from.getApplicationContext(), state == PackageInstaller.STATUS_FAILURE_ABORTED ? "no" : "refused", 0);
    }
}
