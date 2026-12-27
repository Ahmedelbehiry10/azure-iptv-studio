package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Locale;

/** The person's own server for evenings over the internet. Its key is kept locked on the phone, and the page never gets it back. */
final class Cloud {
    private final SharedPreferences store;

    Cloud(Context app) {
        store = app.getSharedPreferences("cloud", Context.MODE_PRIVATE);
    }

    private JSONObject kept() {
        String had = store.getString("server", "");
        if (had.isEmpty()) return null;
        try {
            JSONObject c = new JSONObject(Accounts.unlock(had));
            return new JSONObject().put("address", address(c.getString("address"))).put("key", key(c.getString("key")));
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException lost) {
            return null;
        }
    }

    /** Only a server with a safe line, and nothing after its name. This phone itself needs no safe line. */
    static String address(String text) throws IOException {
        URL to;
        try {
            to = new URL(text.trim());
        } catch (IOException bad) {
            throw new IOException("address");
        }
        if (text.trim().matches("http://127\\.0\\.0\\.1:\\d{2,5}/?")) return text.trim().replaceFirst("/$", "");
        if (!"https".equals(to.getProtocol()) || to.getHost().isEmpty() || to.getUserInfo() != null || !to.getPath().matches("/?") || to.getQuery() != null || to.getRef() != null) throw new IOException("address");
        return "https://" + to.getHost().toLowerCase(Locale.ROOT) + (to.getPort() < 0 ? "" : ":" + to.getPort());
    }

    static String key(String text) throws IOException {
        String k = text.trim().toLowerCase(Locale.ROOT);
        if (!k.matches("[0-9a-f]{64}")) throw new IOException("key");
        return k;
    }

    private static JSONObject call(JSONObject server, String path) throws IOException, JSONException {
        HttpURLConnection line = (HttpURLConnection) new URL(server.getString("address") + path).openConnection();
        try {
            line.setConnectTimeout(10000);
            line.setReadTimeout(12000);
            // The key goes to this address and to no other.
            line.setInstanceFollowRedirects(false);
            line.setUseCaches(false);
            line.setRequestMethod("POST");
            line.setDoOutput(true);
            line.setFixedLengthStreamingMode(0);
            line.setRequestProperty("Authorization", "Bearer " + server.getString("key"));
            line.getOutputStream().close();
            int status = line.getResponseCode();
            if (status != 200) throw new IOException(status == 403 ? "refused" : status == 409 ? "busy" : status == 507 ? "full" : "server");
            java.io.InputStream in = line.getInputStream();
            byte[] b = new byte[4096];
            int n = 0;
            for (int k; n < b.length && (k = in.read(b, n, b.length - n)) > 0; ) n += k;
            try {
                return new JSONObject(new String(b, 0, n, StandardCharsets.UTF_8));
            } catch (JSONException other) {
                throw new IOException("server");
            }
        } finally {
            line.disconnect();
        }
    }

    private static JSONObject told(JSONObject server, JSONObject said) throws JSONException {
        return new JSONObject().put("ready", true).put("address", server.getString("address")).put("used", said.optDouble("used", 0)).put("limit", said.optDouble("limit", 0));
    }

    /** What the page may know: the address, and how much of the free month is used. */
    JSONObject state() throws JSONException {
        JSONObject c = kept();
        if (c == null) return new JSONObject().put("ready", false);
        try {
            return told(c, call(c, "/usage"));
        } catch (IOException e) {
            return new JSONObject().put("ready", true).put("address", c.getString("address")).put("why", word(e));
        }
    }

    /** Tried first, and kept only if it works. The kept key goes on with the address that it was kept with. */
    JSONObject save(String address, String key) throws IOException, JSONException {
        String to = address(address);
        JSONObject had = kept();
        if (key.trim().isEmpty() && had != null && had.getString("address").equals(to)) key = had.getString("key");
        JSONObject c = new JSONObject().put("address", to).put("key", key(key)), said = call(c, "/usage");
        try {
            if (!store.edit().putString("server", Accounts.lock(c.toString())).commit()) throw new IOException("keep");
        } catch (GeneralSecurityException e) {
            throw new IOException("keep", e);
        }
        return told(c, said);
    }

    /** Address and key, for a television of the same person, and past the page. */
    JSONObject whole() {
        return kept();
    }

    void take(JSONObject from) throws IOException, JSONException {
        JSONObject c = new JSONObject().put("address", address(from.getString("address"))).put("key", key(from.getString("key")));
        try {
            store.edit().putString("server", Accounts.lock(c.toString())).apply();
        } catch (GeneralSecurityException e) {
            throw new IOException("keep", e);
        }
    }

    void forget() {
        store.edit().clear().apply();
    }

    /** Opens the room. The page gets the word of the host for this one evening. */
    JSONObject open() throws IOException, JSONException {
        JSONObject c = kept();
        if (c == null) throw new IOException("none");
        JSONObject room = call(c, "/create");
        String owner = room.optString("owner"), invite = room.optString("invite");
        if (!owner.matches("[0-9a-f]{64}") || !invite.matches("[0-9a-f]{64}")) throw new IOException("server");
        return new JSONObject().put("base", c.getString("address")).put("owner", owner).put("invite", invite);
    }

    /** The page has words for these. Everything else is a line that did not open. */
    static String word(Exception e) {
        String m = String.valueOf(e.getMessage());
        return m.matches("refused|busy|full|server|none|address|key|keep") ? m : "line";
    }
}
