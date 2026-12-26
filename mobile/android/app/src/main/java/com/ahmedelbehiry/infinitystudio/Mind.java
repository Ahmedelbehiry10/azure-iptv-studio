package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.IOException;
import java.security.GeneralSecurityException;

/** The key of the assistant. It lies locked on the phone, and leaves it only to the service that it belongs to. */
final class Mind {
    private final SharedPreferences store;

    Mind(Context app) {
        store = app.getSharedPreferences("mind", Context.MODE_PRIVATE);
    }

    String key() {
        String had = store.getString("key", "");
        try {
            return had.isEmpty() ? "" : Accounts.unlock(had);
        } catch (GeneralSecurityException | IOException | RuntimeException lost) {
            return "";
        }
    }

    void save(String text) throws IOException {
        if (text.isEmpty()) {
            store.edit().remove("key").apply();
            return;
        }
        if (!text.matches("[\\w.-]{20,300}")) throw new IOException("key");
        try {
            store.edit().putString("key", Accounts.lock(text)).apply();
        } catch (GeneralSecurityException lost) {
            throw new IOException("lock");
        }
    }
}
