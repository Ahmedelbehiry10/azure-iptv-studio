package com.ahmedelbehiry.infinitystudio;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;

import java.util.Map;

/** Presses the keys of the television for the phone while another app is watched. The person allows it once, in the settings. It reads nothing of what is on the screen. */
public final class Hand extends AccessibilityService {
    private static volatile Hand now;

    static boolean on() {
        return now != null;
    }

    static boolean sleep() {
        Hand h = now;
        return h != null && Build.VERSION.SDK_INT >= 28 && h.performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN);
    }

    static boolean open(Intent it) {
        Hand h = now;
        if (h == null) return false;
        try {
            h.startActivity(it);
            return true;
        } catch (RuntimeException refused) {
            return false;
        }
    }

    static boolean press(String k) {
        Hand h = now;
        if (h == null) return false;
        if ("back".equals(k)) return h.performGlobalAction(GLOBAL_ACTION_BACK);
        // Android has these five keys for a hand since its thirteenth version.
        Integer way = Build.VERSION.SDK_INT < 33 ? null : Map.of("up", GLOBAL_ACTION_DPAD_UP, "down", GLOBAL_ACTION_DPAD_DOWN, "left", GLOBAL_ACTION_DPAD_LEFT, "right", GLOBAL_ACTION_DPAD_RIGHT, "ok", GLOBAL_ACTION_DPAD_CENTER).get(k);
        return way != null && h.performGlobalAction(way);
    }

    @Override
    protected void onServiceConnected() {
        now = this;
        // The television was turned on: the first screen that the person chose comes by itself.
        if (android.os.SystemClock.elapsedRealtime() < 180000 && Hub.front(this)) ours();
    }

    private void ours() {
        try {
            startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setClassName(Hub.LAUNCHER, Hub.LAUNCHER + ".Home").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException refused) {
            // The maker's own stays.
            android.util.Log.w("Hand", refused);
        }
    }

    @Override
    public boolean onUnbind(Intent from) {
        now = null;
        return super.onUnbind(from);
    }

    /** Only the name of the window is looked at: when the first screen of the maker comes up and the person has chosen ours, ours is opened. */
    @Override
    public void onAccessibilityEvent(AccessibilityEvent it) {
        if (it.getPackageName() == null || !it.getPackageName().toString().matches("com\\.google\\.android\\.(?:apps\\.tv\\.launcherx|tvlauncher|leanbacklauncher)|com\\.amazon\\.(?:tv\\.launcher|firelauncher)") || !Hub.front(this)) return;
        ours();
    }

    @Override
    public void onInterrupt() {
    }
}
