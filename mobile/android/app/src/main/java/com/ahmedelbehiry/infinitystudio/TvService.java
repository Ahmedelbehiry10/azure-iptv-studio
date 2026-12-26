package com.ahmedelbehiry.infinitystudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.content.ContextCompat;

/** The film of the television comes through this phone, so the phone stays awake for it while its screen is dark. */
public final class TvService extends Service {
    static final String STOP = "com.ahmedelbehiry.infinitystudio.TV_STOP";
    private static final String ROOM = "tv";
    /** Android ends an app that stops this service before it has shown itself: then it stops itself once it has. */
    private static boolean wanted, seen;
    private WifiManager.WifiLock air;
    private PowerManager.WakeLock mind;

    static void show(Context from, String title) {
        wanted = true;
        try {
            ContextCompat.startForegroundService(from, new Intent(from, TvService.class).putExtra("title", title));
        } catch (IllegalStateException away) {
            // The app is not in sight, and this service runs already.
        }
    }

    static void hide(Context from) {
        wanted = false;
        if (seen) from.stopService(new Intent(from, TvService.class));
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onCreate() {
        super.onCreate();
        air = getSystemService(WifiManager.class).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "infinity:tv");
        air.acquire();
        mind = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "infinity:tv");
        mind.acquire(6 * 3600000L);
    }

    @Override
    public int onStartCommand(Intent what, int flags, int id) {
        String title = what == null ? "" : String.valueOf(what.getStringExtra("title"));
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(ROOM, "العرض على التليفزيون", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 7, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getBroadcast(this, 8, new Intent(STOP).setPackage(getPackageName()), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification said = new Notification.Builder(this, ROOM).setSmallIcon(R.drawable.play).setContentTitle(title).setContentText("شغال على التليفزيون من الموبايل ده").setOngoing(true).setContentIntent(open)
                .addAction(new Notification.Action.Builder(null, "وقّف العرض", stop).build()).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, said, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(1, said);
        seen = true;
        if (!wanted) stopSelf();
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        seen = false;
        if (air.isHeld()) air.release();
        if (mind.isHeld()) mind.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent from) {
        return null;
    }
}
