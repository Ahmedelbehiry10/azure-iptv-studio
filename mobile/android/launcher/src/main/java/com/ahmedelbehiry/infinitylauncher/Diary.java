package com.ahmedelbehiry.infinitylauncher;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;

/** What the assistant keeps for the person: reminders, notes and lists, and what it was told to remember. It is a part of what the safe copy of Infinity Studio holds. */
final class Diary {
    private static final int MOST = 60;
    /** Where Friday and Saturday are free, and not Saturday and Sunday. */
    private static final java.util.List<String> FRIDAY = java.util.List.of("Africa/Cairo", "Africa/Tripoli", "Africa/Khartoum", "Africa/Algiers", "Asia/Riyadh", "Asia/Kuwait", "Asia/Qatar", "Asia/Bahrain", "Asia/Muscat", "Asia/Amman", "Asia/Baghdad", "Asia/Damascus", "Asia/Aden", "Asia/Gaza", "Asia/Hebron");
    private final Context app;
    private final Own own;

    Diary(Context app) {
        this.app = app.getApplicationContext();
        own = Own.of(app);
    }

    JSONArray list(String what) {
        try {
            return new JSONArray(own.text(what, "[]"));
        } catch (JSONException none) {
            return new JSONArray();
        }
    }

    private void keep(String what, JSONArray list) {
        own.put(what, list.toString());
        if ("reminders".equals(what)) arm();
    }

    /** The longest of a kind that is kept, so that the safe copy stays small. */
    private static String cut(String s, int most) {
        s = s.replaceAll("[\\p{Cntrl}<>]", " ").replaceAll("\\s+", " ").trim();
        return s.length() > most ? s.substring(0, most) : s;
    }

    /** `every` is once, day, week, or workdays. Gives its number, or nothing when there are too many. */
    int remind(long at, String text, String every) throws JSONException {
        JSONArray all = list("reminders");
        if (all.length() >= MOST) return 0;
        int id = 1;
        for (int i = 0; i < all.length(); i++) id = Math.max(id, all.getJSONObject(i).optInt("id") + 1);
        all.put(new JSONObject().put("id", id).put("at", at).put("text", cut(text, 160)).put("every", every.matches("day|week|workdays") ? every : "once"));
        keep("reminders", all);
        return id;
    }

    boolean add(String what, String list, String text) throws JSONException {
        JSONArray all = list(what);
        text = cut(text, 240);
        if (text.isEmpty() || all.length() >= MOST * 2) return false;
        all.put(new JSONObject().put("list", cut(list, 40)).put("text", text));
        keep(what, all);
        return true;
    }

    /** Takes out what has this number, or holds these words. Gives how many went. */
    int drop(String what, int id, String words) {
        JSONArray left = new JSONArray(), all = list(what);
        String like = Wit.plain(words);
        for (int i = 0; i < all.length(); i++) {
            JSONObject x = all.optJSONObject(i);
            int n = "reminders".equals(what) ? x.optInt("id") : i + 1;
            if (id > 0 ? n == id : !like.isEmpty() && Wit.plain(x.optString("text")).contains(like)) continue;
            left.put(x);
        }
        if (left.length() < all.length()) keep(what, left);
        return all.length() - left.length();
    }

    int clear(String what, String list) {
        JSONArray left = new JSONArray(), all = list(what);
        for (int i = 0; i < all.length(); i++) if (!list.isEmpty() && !Wit.plain(list).equals(Wit.plain(all.optJSONObject(i).optString("list")))) left.put(all.optJSONObject(i));
        keep(what, left);
        return all.length() - left.length();
    }

    /** When one that comes back is due again: the same hour, the next day that fits. Nothing for one that comes once. */
    static long next(long at, String every, long now) {
        if (!every.matches("day|week|workdays")) return 0;
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        do c.add(Calendar.DAY_OF_YEAR, "week".equals(every) ? 7 : 1);
        while (c.getTimeInMillis() <= now || "workdays".equals(every) && (c.get(Calendar.DAY_OF_WEEK) == Calendar.SATURDAY || c.get(Calendar.DAY_OF_WEEK) == (FRIDAY.contains(c.getTimeZone().getID()) ? Calendar.FRIDAY : Calendar.SUNDAY)));
        return c.getTimeInMillis();
    }

    /** Those whose time has come. They are taken out, or wait for their next day. */
    JSONArray due(long now) throws JSONException {
        JSONArray all = list("reminders"), left = new JSONArray(), out = new JSONArray();
        for (int i = 0; i < all.length(); i++) {
            JSONObject x = all.getJSONObject(i);
            if (x.optLong("at") > now + 1500) {
                left.put(x);
                continue;
            }
            out.put(new JSONObject(x.toString()));
            long again = next(x.optLong("at"), x.optString("every"), now);
            if (again > 0) left.put(x.put("at", again));
        }
        if (out.length() > 0) keep("reminders", left);
        else arm();
        return out;
    }

    /** Android wakes the app at the time of the nearest one. */
    void arm() {
        AlarmManager clock = app.getSystemService(AlarmManager.class);
        if (clock == null) return;
        long first = Long.MAX_VALUE;
        JSONArray all = list("reminders");
        for (int i = 0; i < all.length(); i++) first = Math.min(first, all.optJSONObject(i).optLong("at", Long.MAX_VALUE));
        PendingIntent bell = PendingIntent.getBroadcast(app, 1, new Intent(app, Bell.class).setAction("ring"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        clock.cancel(bell);
        if (first == Long.MAX_VALUE) return;
        first = Math.max(first, System.currentTimeMillis() + 500);
        if (Build.VERSION.SDK_INT < 31 || clock.canScheduleExactAlarms()) clock.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, first, bell);
        else clock.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, first, bell);
    }
}
