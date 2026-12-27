package com.ahmedelbehiry.infinitystudio;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;

import org.json.JSONException;

/** What the first screen of the television shows of this app: the look, the films that were begun, the next match and the order of the apps. Only an app with the same signature reads it. */
public final class Shelf extends ContentProvider {
    static final Uri AT = Uri.parse("content://com.ahmedelbehiry.infinitystudio.shelf/now");

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Cursor query(Uri from, String[] what, String which, String[] with, String order) {
        MatrixCursor one = new MatrixCursor(new String[]{"text"});
        // The person wants the assistant of the launcher to use the same key. Only an app with this signature reaches here.
        if ("key".equals(from.getLastPathSegment())) {
            one.addRow(new Object[]{new Mind(getContext()).key()});
            return one;
        }
        try {
            one.addRow(new Object[]{Hub.of(getContext()).shelf()});
        } catch (JSONException broken) {
            one.addRow(new Object[]{"{}"});
        }
        one.setNotificationUri(getContext().getContentResolver(), AT);
        return one;
    }

    @Override
    public String getType(Uri of) {
        return "vnd.android.cursor.item/shelf";
    }

    @Override
    public Uri insert(Uri to, ContentValues what) {
        return null;
    }

    @Override
    public int delete(Uri from, String which, String[] with) {
        return 0;
    }

    @Override
    public int update(Uri at, ContentValues what, String which, String[] with) {
        if (what == null) return 0;
        Hub hub = Hub.of(getContext());
        try {
            if (what.getAsString("order") != null) hub.order(new org.json.JSONArray(what.getAsString("order")));
            if (what.getAsString("hidden") != null) hub.hidden(new org.json.JSONArray(what.getAsString("hidden")));
            if (what.getAsString("own") != null) hub.own(what.getAsString("own"));
        } catch (JSONException broken) {
            return 0;
        }
        // The person made the launcher their first screen.
        if (what.getAsBoolean("front") != null) hub.front(what.getAsBoolean("front"));
        // Only the hand puts a television to sleep.
        if (what.getAsInteger("sleep") != null || what.getAsBoolean("power") != null) {
            if (!Hand.on()) return 0;
            int minutes = what.getAsInteger("sleep") == null ? -1 : what.getAsInteger("sleep");
            new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
                if (minutes < 0) hub.power();
                else hub.sleep(minutes);
            });
        }
        return 1;
    }
}
