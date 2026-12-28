package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.StatFs;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** How the television itself stands: the room that is left on it, and its line. */
final class Box {
    /** A public file of zeros that is there to try lines with. Nothing of the person goes to it. */
    private static final String TRY = "https://speed.cloudflare.com/__down?bytes=80000000";

    private Box() {
    }

    static JSONObject state(Context app) throws JSONException {
        JSONObject j = new JSONObject().put("net", net(app)).put("cache", size(app.getCacheDir()));
        try {
            StatFs disk = new StatFs(app.getFilesDir().getPath());
            j.put("free", disk.getAvailableBytes()).put("total", disk.getTotalBytes());
        } catch (IllegalArgumentException none) {
            // The card says nothing of it.
        }
        return j;
    }

    private static String net(Context app) {
        ConnectivityManager all = app.getSystemService(ConnectivityManager.class);
        Network now = all == null ? null : all.getActiveNetwork();
        NetworkCapabilities is = now == null ? null : all.getNetworkCapabilities(now);
        if (is == null) return "";
        if (is.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) return "cable";
        if (is.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return "wifi";
        return is.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "mobile" : "";
    }

    private static long size(File of) {
        File[] all = of.listFiles();
        if (all == null) return of.length();
        long sum = 0;
        for (File one : all) sum += size(one);
        return sum;
    }

    /** Takes the file for four seconds at most, and counts what came in each piece of them. */
    static JSONObject speed(Context app) throws JSONException {
        JSONObject j = state(app);
        JSONArray line = new JSONArray();
        HttpURLConnection from = null;
        try {
            from = (HttpURLConnection) new URL(TRY).openConnection();
            from.setConnectTimeout(8000);
            from.setReadTimeout(8000);
            if (from.getResponseCode() != 200) return j;
            byte[] part = new byte[65536];
            long begun = 0, last = 0, all = 0, some = 0, warm = 0, warmAt = 0;
            try (InputStream in = from.getInputStream()) {
                for (int n; (n = in.read(part)) > 0; ) {
                    long now = System.nanoTime();
                    if (begun == 0) begun = last = now;
                    all += n;
                    some += n;
                    // A line takes a moment to come up to its speed.
                    if (warmAt == 0 && now - begun > 700_000_000L) {
                        warmAt = now;
                        warm = all;
                    }
                    if (now - last > 200_000_000L) {
                        line.put(Math.round(some * 8e4 / (now - last)) / 10.0);
                        last = now;
                        some = 0;
                    }
                    if (now - begun > 4_000_000_000L) break;
                }
            }
            long end = System.nanoTime();
            if (warmAt == 0 || all <= warm) {
                warm = 0;
                warmAt = begun;
            }
            if (begun > 0 && end > warmAt) j.put("v", Math.round((all - warm) * 8e4 / (end - warmAt)) / 10.0).put("line", line);
        } catch (IOException none) {
            // The page says that it could not be tried.
        } finally {
            if (from != null) from.disconnect();
        }
        return j;
    }
}
