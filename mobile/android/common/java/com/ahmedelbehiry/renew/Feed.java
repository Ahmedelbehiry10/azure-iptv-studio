package com.ahmedelbehiry.renew;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.PublicKey;
import java.security.Signature;
import java.util.Base64;

/** What a newer version is, as the maker of the app wrote and signed it. The maker signs it with the key of the app itself. */
public final class Feed {
    /** So long the person is asked. Then the new version comes by itself. */
    public static final long ASKED = 3 * 86400000L;
    public final int code;
    public final long size;
    public final String version, file, mark;
    public final JSONObject news;

    private Feed(JSONObject x) throws JSONException, IOException {
        code = x.getInt("code");
        size = x.getLong("size");
        version = x.getString("version");
        file = x.getString("file");
        mark = x.getString("mark");
        news = x.optJSONObject("news") == null ? new JSONObject() : x.getJSONObject("news");
        if (code < 1 || size < 1 || size > 200L << 20 || !version.matches("[\\d.]{1,20}") || !file.matches("[A-Za-z][\\w.-]{0,60}\\.apk") || !mark.matches("[0-9a-f]{64}")) throw new IOException("feed");
    }

    /** The words that were signed, or an error when they are not the maker's. */
    public static String proved(String letter, PublicKey key) throws IOException {
        try {
            JSONObject x = new JSONObject(letter);
            String body = x.getString("body");
            Signature s = Signature.getInstance("SHA256withRSA");
            s.initVerify(key);
            s.update(body.getBytes(StandardCharsets.UTF_8));
            if (!s.verify(Base64.getDecoder().decode(x.getString("sign")))) throw new IOException("sign");
            return body;
        } catch (JSONException | GeneralSecurityException | IllegalArgumentException e) {
            throw new IOException("sign", e);
        }
    }

    /** What is written for this app, or nothing. */
    public static Feed of(String body, String app) throws IOException {
        try {
            JSONObject x = new JSONObject(body).getJSONObject("apps").optJSONObject(app);
            return x == null ? null : new Feed(x);
        } catch (JSONException e) {
            throw new IOException("feed", e);
        }
    }

    /** When the person was first told. A still newer version does not begin the days anew, and a clock that was set back does not make them longer. */
    public static long since(long had, long now) {
        return had <= 0 || had > now ? now : had;
    }

    public static long left(long since, long now, long asked) {
        return Math.max(0, Math.min(asked, since + asked - now));
    }
}
