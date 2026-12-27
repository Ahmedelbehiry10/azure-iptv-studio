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

import androidx.core.content.ContextCompat;

/** Keeps the door of the television open for the phones that were let in, also while another app is watched. */
public final class HubService extends Service {
    private static final String ROOM = "hub";
    private static boolean wanted, seen;

    static void show(Context from) {
        wanted = true;
        if (seen) return;
        try {
            ContextCompat.startForegroundService(from, new Intent(from, HubService.class));
        } catch (IllegalStateException away) {
            // The app is not in sight. The next time that it is, this starts.
        }
    }

    static void hide(Context from) {
        wanted = false;
        if (seen) from.stopService(new Intent(from, HubService.class));
    }

    @Override
    public int onStartCommand(Intent what, int flags, int id) {
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(ROOM, "التحكم من الهاتف", NotificationManager.IMPORTANCE_MIN));
        PendingIntent open = PendingIntent.getActivity(this, 21, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification said = new Notification.Builder(this, ROOM).setSmallIcon(R.drawable.play).setContentTitle("Infinity Studio").setContentText("جاهز للتحكم من الهاتف").setOngoing(true).setContentIntent(open).build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(21, said, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(21, said);
        } catch (RuntimeException refused) {
            stopSelf();
            return START_NOT_STICKY;
        }
        seen = true;
        Hub.of(this).wake();
        if (!wanted && !Hub.of(this).known()) stopSelf();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        seen = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent from) {
        return null;
    }
}
