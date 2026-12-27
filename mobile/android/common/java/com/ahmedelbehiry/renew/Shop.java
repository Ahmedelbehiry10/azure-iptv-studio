package com.ahmedelbehiry.renew;

import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicBoolean;

/** Looks for a newer version of this app, tells of it, and puts it in its place. For three days the person is asked. After that it comes by itself, but never into a film. */
public final class Shop {
    private static final String HOME = "https://github.com/Ahmedelbehiry10/azure-iptv-studio/releases/download/tv/", LETTER = "infinity-update.json", ROOM = "updates";
    private static final int JOB = 31;
    private static final long QUIET = 10 * 60000L;
    private static Shop only;
    private static volatile boolean shown;
    private static volatile long left;
    private final Context app;
    private final SharedPreferences box;
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile Runnable ear;
    private volatile String state = "none";
    private volatile int part;
    private volatile boolean quiet;

    public static synchronized Shop of(Context any) {
        if (only == null) only = new Shop(any.getApplicationContext());
        return only;
    }

    private Shop(Context app) {
        this.app = app;
        box = app.getSharedPreferences("renew", Context.MODE_PRIVATE);
        if (next() != null) state = "new";
    }

    /** Which of the files this one is: "phone", "tv" or "home". */
    public static String kind(Context app) {
        try {
            return String.valueOf(app.getPackageManager().getApplicationInfo(app.getPackageName(), PackageManager.GET_META_DATA).metaData.getString("renew"));
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    public void ear(Runnable to) {
        ear = to;
    }

    /** Whether the person sees the app. */
    public void shown(boolean now) {
        shown = now;
        if (now) {
            box.edit().remove("back").apply();
            app.getSystemService(NotificationManager.class).cancel(ROOM, 1);
        } else left = SystemClock.elapsedRealtime();
    }

    private void to(String now, int share) {
        state = now;
        part = share;
        Runnable e = ear;
        if (e != null) e.run();
    }

    private long asked() {
        String s = mock("wait");
        return s.isEmpty() ? Feed.ASKED : Long.parseLong(s);
    }

    private String mock(String what) {
        if ((app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0) return "";
        String s = Settings.Global.getString(app.getContentResolver(), "infinity_trial_renew_" + what);
        return s == null ? "" : s;
    }

    private PackageInfo me(int flags) {
        try {
            return app.getPackageManager().getPackageInfo(app.getPackageName(), flags);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    @SuppressWarnings("deprecation")
    private int code() {
        return me(0).versionCode;
    }

    /** The newer version that was heard of, or nothing. Only what was proved is kept. */
    private Feed next() {
        try {
            String had = box.getString("letter", "");
            Feed f = had.isEmpty() ? null : Feed.of(had, kind(app));
            return f != null && f.code > code() ? f : null;
        } catch (IOException spoiled) {
            return null;
        }
    }

    public boolean must() {
        return next() != null && Feed.left(box.getLong("since", 0), System.currentTimeMillis(), asked()) == 0;
    }

    public JSONObject view() {
        try {
            Feed f = next();
            JSONObject x = new JSONObject().put("now", me(0).versionName).put("version", f == null ? "" : f.version).put("state", state).put("part", part)
                    // Android wants one leave for this from the person, and keeps it.
                    .put("leave", app.getPackageManager().canRequestPackageInstalls());
            if (f != null) x.put("size", f.size).put("news", f.news).put("must", must()).put("left", Feed.left(box.getLong("since", 0), System.currentTimeMillis(), asked()));
            return x;
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /* ---- the letter ---- */

    @SuppressWarnings("deprecation")
    private PublicKey key() throws IOException {
        try {
            String made = mock("key");
            if (!made.isEmpty()) return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(made)));
            Signature[] all = Build.VERSION.SDK_INT >= 28 ? me(PackageManager.GET_SIGNING_CERTIFICATES).signingInfo.getApkContentsSigners() : me(PackageManager.GET_SIGNATURES).signatures;
            return CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(all[0].toByteArray())).getPublicKey();
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
    }

    private HttpURLConnection line(String name) throws IOException {
        String made = mock("home");
        HttpURLConnection line = (HttpURLConnection) new URL((made.isEmpty() ? HOME : made) + name).openConnection();
        line.setConnectTimeout(15000);
        line.setReadTimeout(30000);
        line.setUseCaches(false);
        if (line.getResponseCode() == 200 && (!made.isEmpty() || "https".equals(line.getURL().getProtocol()))) return line;
        line.disconnect();
        throw new IOException("server");
    }

    /** True when the maker was heard. */
    private boolean look() {
        try {
            HttpURLConnection line = line(LETTER);
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            try (InputStream in = line.getInputStream()) {
                byte[] some = new byte[8192];
                for (int n; (n = in.read(some)) > 0; ) {
                    all.write(some, 0, n);
                    if (all.size() > 1 << 18) throw new IOException("size");
                }
            } finally {
                line.disconnect();
            }
            String body = Feed.proved(new String(all.toByteArray(), java.nio.charset.StandardCharsets.UTF_8), key());
            Feed f = Feed.of(body, kind(app));
            SharedPreferences.Editor e = box.edit().putLong("looked", System.currentTimeMillis());
            if (f == null || f.code <= code()) e.remove("letter").remove("since");
            else e.putString("letter", body).putLong("since", Feed.since(box.getLong("since", 0), System.currentTimeMillis()));
            e.apply();
            return true;
        } catch (IOException | RuntimeException none) {
            return false;
        }
    }

    /** By itself it asks at most every half hour. */
    public void check(boolean now, java.util.function.Consumer<Boolean> then) {
        long ago = System.currentTimeMillis() - box.getLong("looked", 0);
        if (!now && ago >= 0 && ago < 30 * 60000L && mock("home").isEmpty() || !busy.compareAndSet(false, true)) {
            if (then != null) then.accept(true);
            return;
        }
        new Thread(() -> {
            boolean heard;
            try {
                heard = look();
                to(next() == null ? "none" : "new", 0);
            } finally {
                busy.set(false);
            }
            if (then != null) then.accept(heard);
        }, "renew-look").start();
    }

    /* ---- the file ---- */

    public void take() {
        if (busy.compareAndSet(false, true)) new Thread(() -> bring(false), "renew-take").start();
    }

    private void bring(boolean silent) {
        quiet = silent;
        try {
            Feed f = next();
            if (f == null) to("none", 0);
            else put(f);
        } catch (IOException | RuntimeException e) {
            to("line", 0);
        } finally {
            busy.set(false);
        }
    }

    private void put(Feed f) throws IOException {
        to("run", 0);
        PackageInstaller shop = app.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo old : shop.getMySessions()) try {
            shop.abandonSession(old.getSessionId());
        } catch (RuntimeException gone) {
            // It ended by itself.
        }
        PackageInstaller.SessionParams how = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        how.setAppPackageName(app.getPackageName());
        how.setSize(f.size);
        // Since the twelfth Android an app may put its own newer version in its place without a question.
        if (Build.VERSION.SDK_INT >= 31) how.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = shop.createSession(how);
        boolean sent = false;
        try (PackageInstaller.Session sack = shop.openSession(id)) {
            HttpURLConnection line = line(f.file);
            try {
                MessageDigest sum = MessageDigest.getInstance("SHA-256");
                long got = 0;
                try (InputStream in = line.getInputStream(); OutputStream out = sack.openWrite("app", 0, f.size)) {
                    byte[] some = new byte[131072];
                    for (int n, told = 0; (n = in.read(some)) > 0; ) {
                        if ((got += n) > f.size) throw new IOException("size");
                        sum.update(some, 0, n);
                        out.write(some, 0, n);
                        int share = (int) (got * 100 / f.size);
                        if (share >= told + 3) to("run", told = share);
                    }
                    sack.fsync(out);
                }
                StringBuilder mark = new StringBuilder();
                for (byte b : sum.digest()) mark.append(String.format(java.util.Locale.ROOT, "%02x", b));
                if (got != f.size || !f.mark.contentEquals(mark)) throw new IOException("mark");
            } catch (GeneralSecurityException impossible) {
                throw new IllegalStateException(impossible);
            } finally {
                line.disconnect();
            }
            // The person may have come back while it came down in silence.
            if (quiet && !idle()) {
                to("new", 0);
                return;
            }
            box.edit().putBoolean("back", !quiet).commit();
            to("ask", 100);
            sack.commit(PendingIntent.getBroadcast(app, 31, new Intent(app, Answer.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
            sent = true;
        } finally {
            if (!sent) try {
                shop.abandonSession(id);
            } catch (RuntimeException gone) {
                // It ended by itself.
            }
        }
    }

    @SuppressWarnings("deprecation")
    void answered(Intent what) {
        int now = what.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (now == PackageInstaller.STATUS_SUCCESS) return;
        if (now == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = what.getParcelableExtra(Intent.EXTRA_INTENT);
            if (shown && !quiet && ask != null) try {
                app.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (RuntimeException none) {
                // This device has no page for it.
            }
            try {
                app.getPackageManager().getPackageInstaller().abandonSession(what.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, 0));
            } catch (RuntimeException gone) {
                // It ended by itself.
            }
            // Behind the person's back this Android takes nothing. The app asks when it is opened.
            to(quiet ? "new" : "refused", 0);
            return;
        }
        android.util.Log.w("Renew", now + " " + what.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        to(quiet ? "new" : now == PackageInstaller.STATUS_FAILURE_ABORTED ? "no" : "refused", 0);
    }

    /** The new version stands. When the person waited for it, it opens again, where Android lets it. */
    void stands() {
        SharedPreferences.Editor e = box.edit().remove("letter").remove("since").remove("told");
        boolean back = box.getBoolean("back", false);
        e.remove("back").apply();
        state = "none";
        if (!back) return;
        Intent open = opens();
        if ("phone".equals(kind(app))) say("تم التحديث", "افتح التطبيق للمتابعة");
        if (open != null) try {
            app.startActivity(open);
        } catch (RuntimeException kept) {
            // The word above is left, or the key of the app.
        }
    }

    private Intent opens() {
        PackageManager all = app.getPackageManager();
        Intent it = all.getLaunchIntentForPackage(app.getPackageName());
        if (it == null) it = all.getLeanbackLaunchIntentForPackage(app.getPackageName());
        return it == null ? null : it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    @android.annotation.SuppressLint({"DiscouragedApi", "NotificationPermission", "MissingPermission"})
    private void say(String title, String text) {
        NotificationManager say = app.getSystemService(NotificationManager.class);
        say.createNotificationChannel(new NotificationChannel(ROOM, "التحديثات", NotificationManager.IMPORTANCE_DEFAULT));
        Notification.Builder b = new Notification.Builder(app, ROOM).setSmallIcon(app.getResources().getIdentifier("play", "drawable", app.getPackageName())).setContentTitle(title).setContentText(text).setAutoCancel(true);
        Intent open = opens();
        if (open != null) b.setContentIntent(PendingIntent.getActivity(app, 32, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        say.notify(ROOM, 1, b.build());
    }

    /* ---- while nobody looks ---- */

    public void rounds() {
        JobScheduler jobs = app.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(JOB) == null) jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(app, Round.class)).setPeriodic(6 * 3600000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    /** Nobody uses the app, no film goes from it to a television, and none comes down to it. */
    @SuppressWarnings("deprecation")
    private boolean idle() {
        if (shown || SystemClock.elapsedRealtime() - left < (mock("wait").isEmpty() ? QUIET : 0)) return false;
        for (ActivityManager.RunningServiceInfo s : app.getSystemService(ActivityManager.class).getRunningServices(99))
            if (s.service.getPackageName().equals(app.getPackageName()) && s.service.getClassName().matches(".*\\.(Tv|Save|Far)Service")) return false;
        return true;
    }

    void round() {
        if (!busy.compareAndSet(false, true)) return;
        boolean silent = false;
        try {
            look();
            Feed f = next();
            to(f == null ? "none" : "new", 0);
            if (f == null) return;
            silent = must() && idle() && Build.VERSION.SDK_INT >= 31;
            if (!silent && !shown && "phone".equals(kind(app)) && box.getInt("told", 0) != f.code) {
                box.edit().putInt("told", f.code).apply();
                say("نسخة جديدة من Infinity Studio", "النسخة " + f.version + " جاهزة للتثبيت");
            }
        } finally {
            if (!silent) busy.set(false);
        }
        if (silent) bring(true);
    }
}
