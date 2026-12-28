package com.ahmedelbehiry.infinitystudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.content.ContextCompat;

/** Films go on coming down while the person does something else with the phone. */
public final class SaveService extends Service {
    private static final String ROOM = "saves", REST = "rest";
    /** `on`: Android was asked for the service. `up`: it has shown its notice. Stopped between the two, Android shuts the whole app. */
    private static boolean on, up;
    private PowerManager.WakeLock mind;
    private android.net.wifi.WifiManager.WifiLock air;

    static synchronized void refresh(Context app, Saves of) {
        if (!of.busy()) {
            if (up) {
                app.stopService(new Intent(app, SaveService.class));
                on = up = false;
            }
            return;
        }
        if (on) app.getSystemService(NotificationManager.class).notify(2, notice(app, of));
        else try {
            ContextCompat.startForegroundService(app, new Intent(app, SaveService.class));
            on = true;
        } catch (IllegalStateException away) {
            // The app is not in sight. The film comes down as long as Android lets it.
        }
    }

    private static Notification notice(Context from, Saves of) {
        from.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(ROOM, "التنزيلات", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(from, 9, new Intent(from, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent rest = PendingIntent.getService(from, 10, new Intent(from, SaveService.class).setAction(REST), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        int part = of.part();
        Notification.Builder said = new Notification.Builder(from, ROOM).setSmallIcon(R.drawable.save).setContentTitle(of.title().isEmpty() ? "جار التنزيل" : of.title()).setContentText(of.moves() ? "جار النقل إلى مجلد التنزيلات" : "جار التنزيل على الهاتف").setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open).setProgress(100, Math.max(0, part), part < 0);
        if (!of.moves()) said.addAction(new Notification.Action.Builder(null, "إيقاف مؤقت", rest).build());
        return said.build();
    }

    @Override
    public int onStartCommand(Intent what, int flags, int id) {
        Saves of = Saves.of(this);
        Notification said = notice(this, of);
        if (Build.VERSION.SDK_INT >= 29) startForeground(2, said, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else startForeground(2, said);
        synchronized (SaveService.class) {
            on = up = true;
        }
        if (mind == null) {
            mind = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "infinity:saves");
            mind.acquire(6 * 3600000L);
            // Without this the Wi-Fi sleeps between pieces while the screen is dark, and the film crawls.
            android.net.wifi.WifiManager wifi = getApplicationContext().getSystemService(android.net.wifi.WifiManager.class);
            if (wifi != null) {
                air = wifi.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "infinity:saves");
                air.acquire();
            }
        }
        if (what != null && REST.equals(what.getAction())) new Thread(of::rest).start();
        if (!of.busy()) stopSelf();
        return START_NOT_STICKY;
    }

    /** Android gives this kind of work six hours a day. The film goes on from where it was. */
    @Override
    public void onTimeout(int id, int kind) {
        new Thread(Saves.of(this)::rest).start();
        stopSelf();
    }

    @Override
    public void onDestroy() {
        synchronized (SaveService.class) {
            on = up = false;
        }
        if (mind != null && mind.isHeld()) mind.release();
        if (air != null && air.isHeld()) air.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent from) {
        return null;
    }
}
