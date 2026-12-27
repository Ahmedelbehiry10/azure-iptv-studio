package com.ahmedelbehiry.infinitystudio;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Tells of a match before it begins, also while the app is shut. The page writes the list; one alarm waits for the next of them. */
public final class Remind extends BroadcastReceiver {
    private static final String ROOM = "matches";
    private static final long LATE = 30 * 60000L;

    private static SharedPreferences store(Context from) {
        return from.getSharedPreferences("matches", Context.MODE_PRIVATE);
    }

    static void keep(Context from, JSONArray list) {
        store(from).edit().putString("list", list.toString()).apply();
        next(from, list, System.currentTimeMillis());
    }

    @Override
    public void onReceive(Context from, Intent why) {
        long now = System.currentTimeMillis();
        // A television that was started anew waits for its phones again.
        if (why.getAction() != null && Hub.here(from) && Hub.of(from).known()) HubService.show(from);
        try {
            JSONArray list = new JSONArray(store(from).getString("list", "[]")), left = new JSONArray();
            for (int k = 0; k < list.length(); k++) {
                JSONObject match = list.getJSONObject(k);
                long at = match.getLong("at");
                if (at > now + 60000) left.put(match);
                else if (at > now - LATE) tell(from, match);
            }
            keep(from, left);
        } catch (JSONException broken) {
            // The page writes the list anew the next time.
        }
    }

    /** The phone may bring it a few minutes late while it sleeps: an exact alarm would need a permission of its own. */
    private static void next(Context from, JSONArray list, long now) {
        long first = Long.MAX_VALUE;
        for (int k = 0; k < list.length(); k++) {
            long at = list.optJSONObject(k) == null ? 0 : list.optJSONObject(k).optLong("at");
            if (at > now) first = Math.min(first, at);
        }
        PendingIntent me = PendingIntent.getBroadcast(from, 11, new Intent(from, Remind.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        AlarmManager clock = from.getSystemService(AlarmManager.class);
        if (first == Long.MAX_VALUE) clock.cancel(me);
        else clock.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, first, me);
    }

    private static void tell(Context from, JSONObject match) {
        NotificationManager say = from.getSystemService(NotificationManager.class);
        say.createNotificationChannel(new NotificationChannel(ROOM, "المواعيد", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open = PendingIntent.getActivity(from, 12, new Intent(from, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        say.notify("match", match.optString("id").hashCode(), new Notification.Builder(from, ROOM).setSmallIcon(R.drawable.play).setContentTitle(match.optString("title")).setContentText(match.optString("text")).setContentIntent(open).setAutoCancel(true).build());
    }
}
