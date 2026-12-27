package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The person's key to the service that the assistant thinks with. It lies locked on this television, is never shown, and goes to that service alone. */
final class Safe {
    private static final String NAME = "infinity-home-mind";
    private final Context app;
    private final SharedPreferences box;

    Safe(Context app) {
        this.app = app.getApplicationContext();
        box = this.app.getSharedPreferences("Safe", Context.MODE_PRIVATE);
    }

    static boolean fits(String key) {
        return key != null && key.matches("[\\w.-]{20,300}");
    }

    private static SecretKey lock() throws GeneralSecurityException, IOException {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        SecretKey had = (SecretKey) keys.getKey(NAME, null);
        if (had != null) return had;
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        maker.init(new KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return maker.generateKey();
    }

    boolean has() {
        return !box.getString("key", "").isEmpty() || !mock(app, "key").isEmpty();
    }

    String key() {
        if (!mock(app, "key").isEmpty()) return mock(app, "key");
        String[] two = box.getString("key", "").split("\\.");
        if (two.length != 2) return "";
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, lock(), new GCMParameterSpec(128, Base64.decode(two[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(two[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IOException | RuntimeException lost) {
            return "";
        }
    }

    /** Nothing takes it away. */
    boolean save(String key) {
        if (key.isEmpty()) {
            box.edit().remove("key").apply();
            return true;
        }
        if (!fits(key)) return false;
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, lock());
            box.edit().putString("key", Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(c.doFinal(key.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP)).apply();
            return true;
        } catch (GeneralSecurityException | IOException | RuntimeException lost) {
            return false;
        }
    }

    /** The trials on GitHub talk to a made service. An app that is given out never listens to this. */
    static String mock(Context app, String what) {
        if ((app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0) return "";
        String s = Settings.Global.getString(app.getContentResolver(), "infinity_trial_" + what);
        return s == null ? "" : s;
    }
}
