package com.ahmedelbehiry.infinitylauncher;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;

/** The time of a reminder has come, or the television was turned on and the clock has to be set anew. */
public final class Bell extends BroadcastReceiver {
    @Override
    public void onReceive(Context app, Intent why) {
        try {
            JSONArray due = new Diary(app).due(System.currentTimeMillis());
            if (due.length() > 0) ring(app, due);
        } catch (JSONException broken) {
            android.util.Log.w("Bell", broken);
        }
    }

    /** Over another app Android shows a page only with the person's leave. Without it a line of words and the tone tell of it. */
    static void ring(Context app, JSONArray due) {
        if (Home.seen || Settings.canDrawOverlays(app)) try {
            app.startActivity(new Intent(app, Notice.class).putExtra("due", due.toString()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
            return;
        } catch (RuntimeException refused) {
            // The line of words is left.
        }
        StringBuilder all = new StringBuilder();
        for (int i = 0; i < due.length(); i++) all.append(i > 0 ? "\n" : "").append(due.optJSONObject(i).optString("text"));
        Toast.makeText(app, all, Toast.LENGTH_LONG).show();
        chime(app);
    }

    static void chime(Context app) {
        MediaPlayer tone = MediaPlayer.create(app, R.raw.sound_startup, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(), 0);
        if (tone == null) return;
        tone.setOnCompletionListener(MediaPlayer::release);
        tone.start();
    }
}
