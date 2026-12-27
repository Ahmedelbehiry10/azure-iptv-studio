package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The subscriptions of the person. They are kept locked with a key that never leaves the phone, and the page never gets the word back. */
final class Accounts {
    static final class Refused extends IOException {
        Refused(String why) {
            super(why);
        }
    }

    private static final String KEY = "infinity-accounts";
    private final SharedPreferences store;
    private List<JSONObject> all = new ArrayList<>();
    private volatile Set<String> hosts = Collections.emptySet();

    private static Accounts only;

    /** The one that the window and the line to the phones share, so that neither writes over the other. */
    static synchronized Accounts of(Context any) {
        if (only == null) only = new Accounts(any.getApplicationContext());
        return only;
    }

    Accounts(Context app) {
        store = app.getSharedPreferences("accounts", Context.MODE_PRIVATE);
        String kept = store.getString("all", "");
        if (!kept.isEmpty()) try {
            JSONArray list = new JSONArray(unlock(kept));
            for (int i = 0; i < list.length(); i++) all.add(list.getJSONObject(i));
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException lost) {
            // The key of the phone is gone, so what it locked is gone too. The person adds the subscription again.
            all = new ArrayList<>();
        }
        learn();
    }

    private void learn() {
        Set<String> now = new HashSet<>();
        for (JSONObject a : all) try {
            now.add(new URL(a.getString("url")).getHost());
        } catch (IOException | JSONException ignored) {
            // It was checked when it was added.
        }
        hosts = now;
    }

    /** The servers that the person wrote down. */
    Set<String> hosts() {
        return hosts;
    }

    synchronized JSONObject find(String id) {
        for (JSONObject a : all) if (a.optString("id").equals(id)) return a;
        return null;
    }

    synchronized JSONArray shown() throws JSONException {
        JSONArray out = new JSONArray();
        for (JSONObject a : all) out.put(shown(a));
        return out;
    }

    private static JSONObject shown(JSONObject a) throws JSONException {
        return new JSONObject().put("id", a.getString("id")).put("kind", a.getString("kind")).put("name", a.getString("name")).put("until", a.optLong("until")).put("lines", a.optInt("lines")).put("trial", a.optBoolean("trial")).put("mark", mark(a));
    }

    /** The same on every device for the same subscription. Nobody can read the address out of it. */
    static String mark(JSONObject a) {
        try {
            byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(("infinity\n" + a.optString("kind") + "\n" + a.optString("url") + "\n" + a.optString("user")).getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < 8; i++) hex.append(String.format(java.util.Locale.ROOT, "%02x", h[i]));
            return hex.toString();
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** Everything, for a television of the same person. It goes there behind the lock of Wire.java and past the page. */
    synchronized JSONArray whole() {
        return new JSONArray(all);
    }

    /** Subscriptions from the phone of the person. Tells which number each of them has here. */
    synchronized JSONObject take(JSONArray list) throws IOException, JSONException {
        JSONObject ids = new JSONObject();
        for (int i = 0; i < Math.min(50, list.length()); i++) {
            JSONObject from = list.getJSONObject(i);
            String kind = from.getString("kind"), id = from.getString("id");
            if (!kind.matches("xtream|m3u") || !id.matches("[0-9a-f]{12}")) throw new IOException("line");
            Net.address(null, from.getString("url"));
            JSONObject made = new JSONObject().put("kind", kind).put("url", from.getString("url")).put("name", from.optString("name")).put("until", from.optLong("until")).put("lines", from.optInt("lines")).put("trial", from.optBoolean("trial"));
            if ("xtream".equals(kind)) made.put("user", from.getString("user")).put("pass", from.getString("pass"));
            if (from.optJSONArray("ways") != null) made.put("ways", from.getJSONArray("ways"));
            JSONObject old = null;
            for (JSONObject a : all) if (mark(a).equals(mark(made))) old = a;
            if (old == null) old = find(id);
            made.put("id", old == null ? id : old.getString("id"));
            if (old == null) all.add(made);
            else all.set(all.indexOf(old), made);
            ids.put(id, made.getString("id"));
        }
        keep();
        return ids;
    }

    /** Asks the server first, and keeps only what it takes. */
    JSONObject join(JSONObject ask) throws IOException, JSONException {
        String kind = ask.getString("kind"), url = ask.getString("url").trim(), name = ask.optString("name").trim();
        if (url.length() > 2000) throw new Refused("address");
        URL to;
        try {
            to = Net.address(null, url);
        } catch (IOException bad) {
            throw new Refused("address");
        }
        JSONObject made = new JSONObject().put("kind", kind).put("url", url);
        Set<String> trusted = Collections.singleton(to.getHost());
        if ("xtream".equals(kind)) {
            made.put("user", ask.getString("user").trim()).put("pass", ask.getString("pass").trim());
            HttpURLConnection line = Net.open(api(made, null), trusted, Collections.emptyMap(), 25000);
            JSONObject user;
            try {
                int status = line.getResponseCode();
                if (status == 401 || status == 403) throw new Refused("refused");
                if (status != 200) throw new Refused("server");
                user = new JSONObject(text(line.getInputStream(), 400000)).optJSONObject("user_info");
            } catch (JSONException notJson) {
                throw new Refused("server");
            } finally {
                line.disconnect();
            }
            if (user == null) throw new Refused("server");
            if (user.optInt("auth", 1) == 0) throw new Refused("refused");
            String state = user.optString("status", "Active");
            if (state.equalsIgnoreCase("expired")) throw new Refused("expired");
            if (state.equalsIgnoreCase("banned") || state.equalsIgnoreCase("disabled")) throw new Refused("refused");
            made.put("until", user.optLong("exp_date")).put("lines", user.optInt("max_connections")).put("trial", "1".equals(user.optString("is_trial")));
            JSONArray ways = user.optJSONArray("allowed_output_formats");
            if (ways != null) made.put("ways", ways);
        } else if ("m3u".equals(kind)) {
            HttpURLConnection line = Net.open(url, trusted, Collections.emptyMap(), 45000);
            try {
                int status = line.getResponseCode();
                if (status == 401 || status == 403) throw new Refused("refused");
                if (status != 200) throw new Refused("server");
                if (!text(line.getInputStream(), 4000).contains("#EXT")) throw new Refused("list");
            } finally {
                line.disconnect();
            }
        } else throw new Refused("address");
        synchronized (this) {
            JSONObject old = null;
            for (JSONObject a : all) if (a.getString("kind").equals(kind) && a.getString("url").equals(url) && a.optString("user").equals(made.optString("user"))) old = a;
            byte[] id = new byte[6];
            new SecureRandom().nextBytes(id);
            StringBuilder hex = new StringBuilder();
            for (byte b : id) hex.append(String.format("%02x", b));
            made.put("id", old == null ? hex.toString() : old.getString("id")).put("name", name.isEmpty() ? old == null ? "اشتراكي" + (all.isEmpty() ? "" : " " + (all.size() + 1)) : old.getString("name") : name.substring(0, Math.min(60, name.length())));
            if (old != null) all.remove(old);
            all.add(made);
            keep();
            return shown(made);
        }
    }

    synchronized void part(String id) throws IOException {
        JSONObject a = find(id);
        if (a == null) return;
        all.remove(a);
        keep();
    }

    private void keep() throws IOException {
        learn();
        try {
            if (!store.edit().putString("all", lock(new JSONArray(all).toString())).commit()) throw new IOException("keep");
        } catch (GeneralSecurityException e) {
            throw new IOException("keep", e);
        }
    }

    /* ---- the addresses of the server ---- */

    private static String safe(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8").replace("+", "%20");
        } catch (java.io.UnsupportedEncodingException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static String api(JSONObject a, String action) throws JSONException {
        return a.getString("url") + "/player_api.php?username=" + safe(a.getString("user")) + "&password=" + safe(a.getString("pass")) + (action == null ? "" : "&action=" + action);
    }

    /** Where a title may be found, the best way first. */
    static List<String> film(JSONObject a, String type, String id, String ext) throws JSONException, IOException {
        if (!"xtream".equals(a.getString("kind")) || !id.matches("\\d{1,18}") || !ext.matches("[a-z0-9]{0,5}")) throw new IOException("address");
        String who = safe(a.getString("user")) + "/" + safe(a.getString("pass")) + "/", at = a.getString("url") + "/";
        List<String> out = new ArrayList<>();
        if (!"live".equals(type)) {
            out.add(at + ("series".equals(type) ? "series/" : "movie/") + who + id + "." + (ext.isEmpty() ? "mp4" : ext));
            return out;
        }
        JSONArray ways = a.optJSONArray("ways");
        String said = ways == null ? "" : ways.toString();
        if (said.contains("m3u8") || said.isEmpty()) out.add(at + "live/" + who + id + ".m3u8");
        out.add(at + "live/" + who + id + ".ts");
        out.add(at + who + id);
        if (out.size() == 2) out.add(at + "live/" + who + id + ".m3u8");
        return out;
    }

    private static String text(InputStream from, int most) throws IOException {
        StringBuilder out = new StringBuilder();
        char[] part = new char[4096];
        try (BufferedReader in = new BufferedReader(new InputStreamReader(from, StandardCharsets.UTF_8))) {
            for (int n; out.length() < most && (n = in.read(part)) > 0; ) out.append(part, 0, n);
        }
        return out.toString();
    }

    /* ---- the lock ---- */

    private static SecretKey key() throws GeneralSecurityException, IOException {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        SecretKey had = (SecretKey) keys.getKey(KEY, null);
        if (had != null) return had;
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        maker.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return maker.generateKey();
    }

    static String lock(String text) throws GeneralSecurityException, IOException {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        return Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(c.doFinal(text.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
    }

    static String unlock(String kept) throws GeneralSecurityException, IOException {
        String[] two = kept.split("\\.");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(two[0], Base64.NO_WRAP)));
        return new String(c.doFinal(Base64.decode(two[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }
}
