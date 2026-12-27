package com.ahmedelbehiry.infinitystudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;

import androidx.core.content.ContextCompat;

import org.json.JSONObject;

/** The film of the television on the locked screen of the phone: play, ten seconds back and on, and the sound with the keys at its side. */
public final class FarService extends Service {
    private static final String ROOM = "far", DO = "do";
    private static final int STEPS = 25;
    private static FarService now;
    private static JSONObject last;
    private static boolean asked;
    private MediaSession deck;
    private VolumeProvider loud;
    private String told = "";

    /** What the television says of itself. While a film is on there, it stands on the locked screen. */
    static void follow(Context app, JSONObject x) {
        JSONObject film = x.optJSONObject("playing");
        if ("away".equals(x.optString("op")) || film == null || !film.optString("error").isEmpty()) {
            hide(app);
            return;
        }
        last = x;
        if (now != null) now.paint();
        else if (!asked) try {
            asked = true;
            ContextCompat.startForegroundService(app, new Intent(app, FarService.class));
        } catch (IllegalStateException away) {
            // The app is not in sight.
            asked = false;
        }
    }

    static void hide(Context app) {
        last = null;
        if (now != null) app.stopService(new Intent(app, FarService.class));
    }

    private Far far() {
        return Far.of(this);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(ROOM, "ريموت التليفزيون", NotificationManager.IMPORTANCE_LOW));
        deck = new MediaSession(this, "infinity-far");
        deck.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                far().act("toggle", null, null);
            }

            @Override
            public void onPause() {
                far().act("toggle", null, null);
            }

            @Override
            public void onSeekTo(long at) {
                far().act("seek", "t", at / 1000.0);
            }

            @Override
            public void onRewind() {
                far().act("jump", "d", -10);
            }

            @Override
            public void onFastForward() {
                far().act("jump", "d", 10);
            }

            @Override
            public void onStop() {
                far().act("close", null, null);
            }
        });
        loud = new VolumeProvider(VolumeProvider.VOLUME_CONTROL_ABSOLUTE, STEPS, STEPS / 2) {
            @Override
            public void onSetVolumeTo(int v) {
                setCurrentVolume(v);
                far().act("volume", "v", v / (double) STEPS);
            }

            @Override
            public void onAdjustVolume(int by) {
                if (by != 0) onSetVolumeTo(Math.max(0, Math.min(STEPS, getCurrentVolume() + by)));
            }
        };
        deck.setPlaybackToRemote(loud);
        deck.setActive(true);
        now = this;
    }

    private PendingIntent press(String what, int code) {
        return PendingIntent.getService(this, code, new Intent(this, FarService.class).putExtra(DO, what), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification.Action key(int icon, String name, String what, int code) {
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), name, press(what, code)).build();
    }

    private Notification made() {
        JSONObject film = last == null ? null : last.optJSONObject("playing");
        boolean on = film != null && film.optBoolean("on"), live = film != null && film.optBoolean("live");
        PendingIntent open = PendingIntent.getActivity(this, 31, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder n = new Notification.Builder(this, ROOM).setSmallIcon(R.drawable.play).setContentTitle(film == null ? "Infinity Studio" : film.optString("t")).setContentText("شغال على التليفزيون").setOngoing(true).setContentIntent(open).setVisibility(Notification.VISIBILITY_PUBLIC).setOnlyAlertOnce(true);
        if (!live) n.addAction(key(R.drawable.back10, "ارجع ١٠ ثواني", "back", 32));
        n.addAction(key(on ? R.drawable.pause : R.drawable.play, on ? "إيقاف" : "تشغيل", "toggle", 33));
        if (!live) n.addAction(key(R.drawable.on10, "قدّم ١٠ ثواني", "on", 34));
        return n.setStyle(new Notification.MediaStyle().setMediaSession(deck.getSessionToken()).setShowActionsInCompactView(live ? new int[]{0} : new int[]{0, 1, 2})).build();
    }

    private void paint() {
        JSONObject x = last, film = x == null ? null : x.optJSONObject("playing");
        if (film == null) return;
        boolean live = film.optBoolean("live"), on = film.optBoolean("on");
        long may = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP | (live ? 0 : PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_REWIND | PlaybackState.ACTION_FAST_FORWARD);
        deck.setPlaybackState(new PlaybackState.Builder().setActions(may).setState(film.optBoolean("wait") ? PlaybackState.STATE_BUFFERING : on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, live ? PlaybackState.PLAYBACK_POSITION_UNKNOWN : film.optLong("at") * 1000, on ? 1 : 0).build());
        if (!x.isNull("vol")) loud.setCurrentVolume((int) Math.round(x.optDouble("vol", 0.5) * STEPS));
        String flat = film.optString("t") + film.optString("sub") + film.optLong("d") + on + live;
        if (flat.equals(told)) return;
        told = flat;
        deck.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, film.optString("t")).putString(MediaMetadata.METADATA_KEY_ARTIST, "شغال على التليفزيون").putLong(MediaMetadata.METADATA_KEY_DURATION, live ? -1 : film.optLong("d") * 1000).build());
        getSystemService(NotificationManager.class).notify(31, made());
    }

    @Override
    public int onStartCommand(Intent what, int flags, int id) {
        asked = false;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(31, made(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(31, made());
        } catch (RuntimeException refused) {
            stopSelf();
            return START_NOT_STICKY;
        }
        String press = what == null ? null : what.getStringExtra(DO);
        if ("toggle".equals(press)) far().act("toggle", null, null);
        else if (press != null) far().act("jump", "d", "back".equals(press) ? -10 : 10);
        if (last == null) stopSelf();
        else paint();
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        now = null;
        asked = false;
        deck.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent from) {
        return null;
    }
}
