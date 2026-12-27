package com.ahmedelbehiry.infinitystudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;

/** Looks for new episodes of the shows that the person follows, a few times a day, and tells of them once. */
public final class Follow extends JobService {
    private static final int JOB = 21;
    private static final String ROOM = "episodes";
    private volatile Thread at;

    private static SharedPreferences store(Context from) {
        return from.getSharedPreferences("follow", Context.MODE_PRIVATE);
    }

    /** What the page follows now. A show that was told of already is not told of again. */
    static void keep(Context from, JSONArray list) {
        store(from).edit().putString("list", list.toString()).apply();
        JobScheduler jobs = from.getSystemService(JobScheduler.class);
        if (list.length() == 0) jobs.cancel(JOB);
        else if (jobs.getPendingJob(JOB) == null) jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(from, Follow.class)).setPeriodic(6 * 3600000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    @Override
    public boolean onStartJob(JobParameters job) {
        Thread t = new Thread(() -> {
            look();
            jobFinished(job, false);
        }, "follow");
        at = t;
        t.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        Thread t = at;
        if (t != null) t.interrupt();
        return true;
    }

    private void look() {
        Accounts accounts = new Accounts(this);
        SharedPreferences store = store(this);
        try {
            JSONArray list = new JSONArray(store.getString("list", "[]"));
            for (int k = 0; k < list.length() && !Thread.currentThread().isInterrupted(); k++) {
                JSONObject show = list.getJSONObject(k), account = accounts.find(show.getString("account"));
                String id = show.getString("i"), name = "told " + show.getString("account") + " " + id;
                if (account == null || !"xtream".equals(account.getString("kind")) || !id.matches("\\d{1,18}")) continue;
                Set<String> there;
                try {
                    there = episodes(new JSONObject(read(Accounts.api(account, "get_series_info") + "&series_id=" + id, accounts.hosts())).opt("episodes"));
                } catch (IOException | JSONException | RuntimeException later) {
                    continue;
                }
                Set<String> had = new HashSet<>(store.getStringSet(name, Set.of()));
                JSONArray ids = show.getJSONArray("ids");
                for (int i = 0; i < ids.length(); i++) had.add(ids.getString(i));
                there.removeAll(had);
                if (there.isEmpty() || had.isEmpty()) continue;
                tell(name.hashCode(), show.getString("name"), there.size());
                had.addAll(there);
                store.edit().putStringSet(name, had).apply();
            }
        } catch (JSONException broken) {
            // The page writes the list anew the next time.
        }
    }

    /** The numbers of all episodes, from any of the shapes that servers send. */
    static Set<String> episodes(Object of) {
        Set<String> out = new HashSet<>();
        if (of instanceof JSONArray) {
            JSONArray a = (JSONArray) of;
            for (int i = 0; i < a.length(); i++) out.addAll(episodes(a.opt(i)));
        } else if (of instanceof JSONObject) {
            JSONObject o = (JSONObject) of;
            String id = o.optString("id");
            if (o.has("episode_num") || id.matches("\\d{1,18}")) {
                if (!id.isEmpty()) out.add(id);
            } else for (Iterator<String> i = o.keys(); i.hasNext(); ) out.addAll(episodes(o.opt(i.next())));
        }
        return out;
    }

    private static String read(String address, Set<String> hosts) throws IOException {
        HttpURLConnection line = Net.open(address, hosts, Map.of(), 30000);
        try {
            if (line.getResponseCode() != 200) throw new IOException("server");
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            InputStream in = line.getInputStream();
            byte[] b = new byte[32768];
            for (int n; (n = in.read(b)) > 0; ) {
                all.write(b, 0, n);
                if (all.size() > 12 << 20) throw new IOException("too big");
            }
            return new String(all.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            line.disconnect();
        }
    }

    private void tell(int number, String name, int n) {
        NotificationManager say = getSystemService(NotificationManager.class);
        say.createNotificationChannel(new NotificationChannel(ROOM, "حلقات جديدة", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(this, 9, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        say.notify(number, new Notification.Builder(this, ROOM).setSmallIcon(R.drawable.play).setContentTitle(name).setContentText(n == 1 ? "صدرت حلقة جديدة" : n == 2 ? "صدرت حلقتان جديدتان" : "صدر " + n + (n < 11 ? " حلقات جديدة" : " حلقة جديدة")).setContentIntent(open).setAutoCancel(true).build());
    }
}
