package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** What the person chose for this screen. It is told to Infinity Studio too, so that its safe copy holds it. The secret number stays here. */
final class Own {
    private final SharedPreferences box;
    private JSONObject all;

    private static Own one;

    /** One for the whole app: a reminder that rings writes here as the first screen does. */
    static synchronized Own of(Context app) {
        if (one == null) one = new Own(app.getApplicationContext());
        return one;
    }

    private Own(Context app) {
        box = app.getSharedPreferences("Home", Context.MODE_PRIVATE);
        JSONObject had;
        try {
            had = new JSONObject(box.getString("own", "{}"));
        } catch (JSONException broken) {
            had = new JSONObject();
        }
        all = had;
    }

    boolean on(String what, boolean unless) {
        return all.optBoolean(what, unless);
    }

    String text(String what, String unless) {
        return all.optString(what, unless);
    }

    boolean has(String what) {
        return all.has(what);
    }

    void put(String what, Object v) {
        try {
            all.put(what, v).put("at", System.currentTimeMillis());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        box.edit().putString("own", all.toString()).apply();
    }

    /** When the person last put a new version off. It belongs to this television alone. */
    long late() {
        return box.getLong("late", 0);
    }

    void late(long now) {
        box.edit().putLong("late", now).apply();
    }

    long at() {
        return all.optLong("at");
    }

    String out() {
        return all.toString();
    }

    /** What came back from a safe copy, or from a television that was set up before. */
    boolean take(JSONObject from) {
        if (from == null || from.optLong("at") <= all.optLong("at")) return false;
        all = from;
        box.edit().putString("own", all.toString()).apply();
        return true;
    }

    /* ---- the apps that are locked ---- */

    boolean locked(String app) {
        return hasPin() && (all.optString("locked", "[]")).contains('"' + app + '"');
    }

    void lock(String app, boolean on) {
        JSONArray now = new JSONArray();
        try {
            JSONArray had = new JSONArray(all.optString("locked", "[]"));
            for (int i = 0; i < had.length(); i++) if (!app.equals(had.optString(i))) now.put(had.optString(i));
        } catch (JSONException none) {
            // It begins empty.
        }
        if (on) now.put(app);
        put("locked", now.toString());
    }

    boolean hasPin() {
        return !box.getString("pin", "").isEmpty();
    }

    void pin(String number) {
        if (number == null) {
            box.edit().remove("pin").apply();
            return;
        }
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        box.edit().putString("pin", Base64.encodeToString(salt, Base64.NO_WRAP) + ":" + mix(number, salt)).apply();
    }

    boolean right(String number) {
        String[] had = box.getString("pin", "").split(":");
        return had.length == 2 && MessageDigest.isEqual(mix(number, Base64.decode(had[0], Base64.NO_WRAP)).getBytes(), had[1].getBytes());
    }

    private static String mix(String number, byte[] salt) {
        try {
            return Base64.encodeToString(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(new PBEKeySpec(number.toCharArray(), salt, 20000, 256)).getEncoded(), Base64.NO_WRAP);
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
