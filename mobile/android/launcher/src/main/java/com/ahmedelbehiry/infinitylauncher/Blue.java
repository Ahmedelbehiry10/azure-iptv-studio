package com.ahmedelbehiry.infinitylauncher;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** Remotes, headphones and speakers: which there are, which are joined now, and a search for new ones. A television has no page of its own for this under the name that phones use. */
@SuppressLint("MissingPermission")
final class Blue {
    static final int ASK = 8;
    /** The page of a television that joins remotes and headphones, then the names that boxes made out of phones know. */
    private static final String[] DOORS = {"com.google.android.intent.action.CONNECT_INPUT", "android.settings.BLUETOOTH_PAIRING_SETTINGS", Settings.ACTION_BLUETOOTH_SETTINGS};
    /** Sound, calls and remotes. The last has no name in the public list. */
    private static final int[] WAYS = {BluetoothProfile.A2DP, BluetoothProfile.HEADSET, 4};
    private final Home home;
    private final Map<String, Tile> shown = new LinkedHashMap<>();
    private final Map<Integer, BluetoothProfile> ways = new LinkedHashMap<>();
    private final Set<String> joined = new HashSet<>();
    private Home.Layer layer;
    private Tile seek;
    private float y;
    private String joins = "";

    private final BroadcastReceiver news = new BroadcastReceiver() {
        @Override
        @SuppressWarnings("deprecation")
        public void onReceive(Context from, Intent it) {
            if (layer == null) return;
            BluetoothDevice d = it.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            switch (String.valueOf(it.getAction())) {
                case BluetoothAdapter.ACTION_DISCOVERY_STARTED, BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> seeks();
                case BluetoothDevice.ACTION_FOUND, BluetoothDevice.ACTION_NAME_CHANGED -> {
                    if (d != null) add(d);
                }
                case BluetoothDevice.ACTION_ACL_CONNECTED -> {
                    if (d != null) joined.add(d.getAddress());
                    states();
                }
                case BluetoothDevice.ACTION_ACL_DISCONNECTED -> {
                    if (d != null) joined.remove(d.getAddress());
                    states();
                }
                case BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                    if (d != null) bond(d, it.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.BOND_NONE));
                }
                default -> {
                }
            }
        }
    };

    Blue(Home home) {
        this.home = home;
    }

    private BluetoothAdapter radio() {
        BluetoothManager m = home.getSystemService(BluetoothManager.class);
        return m == null ? null : m.getAdapter();
    }

    private static String[] leave() {
        return Build.VERSION.SDK_INT >= 31 ? new String[]{Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN} : new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
    }

    private boolean may() {
        for (String one : leave()) if (home.checkSelfPermission(one) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    void open() {
        if (radio() == null) {
            home.note(home.say("blue-none"));
            home.main.postDelayed(this::door, 1800);
        } else if (!may()) home.requestPermissions(leave(), ASK);
        else if (!radio().isEnabled()) try {
            home.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), ASK);
        } catch (RuntimeException none) {
            door();
        }
        else page();
    }

    /** The person answered the question of Android. Without the leave the page of the television is left. */
    void allowed() {
        if (may()) open();
        else {
            home.note(home.say("blue-leave"));
            home.main.postDelayed(this::door, 2200);
        }
    }

    void turned(int how) {
        if (how == Activity.RESULT_OK) open();
    }

    private void door() {
        still();
        for (String one : DOORS) try {
            home.startActivity(new Intent(one));
            return;
        } catch (RuntimeException none) {
            // This television calls it by another name.
        }
        home.page(Settings.ACTION_SETTINGS);
    }

    private void page() {
        if (layer != null) return;
        layer = home.sheet("blue", home.say("blue"), 700);
        shown.clear();
        joined.clear();
        y = 196;
        put(seek = home.stay(home.say("blue-seek"), R.drawable.find, "", this::seek));
        put(home.stay(home.say("blue-door"), R.drawable.tv, "", this::door));
        for (BluetoothDevice d : radio().getBondedDevices()) add(d);
        IntentFilter all = new IntentFilter(BluetoothDevice.ACTION_FOUND);
        for (String one : new String[]{BluetoothDevice.ACTION_NAME_CHANGED, BluetoothDevice.ACTION_ACL_CONNECTED, BluetoothDevice.ACTION_ACL_DISCONNECTED, BluetoothDevice.ACTION_BOND_STATE_CHANGED, BluetoothAdapter.ACTION_DISCOVERY_STARTED, BluetoothAdapter.ACTION_DISCOVERY_FINISHED}) all.addAction(one);
        // These come from the Bluetooth of the system, which is not the system itself.
        ContextCompat.registerReceiver(home, news, all, ContextCompat.RECEIVER_EXPORTED);
        for (int way : WAYS) try {
            radio().getProfileProxy(home, new BluetoothProfile.ServiceListener() {
                @Override
                public void onServiceConnected(int which, BluetoothProfile it) {
                    if (layer == null) radio().closeProfileProxy(which, it);
                    else {
                        ways.put(which, it);
                        states();
                    }
                }

                @Override
                public void onServiceDisconnected(int which) {
                    ways.remove(which);
                }
            }, way);
        } catch (RuntimeException none) {
            // This television does not have that one.
        }
        layer.gone = this::shut;
        home.show(layer, seek, 6000);
        seek();
    }

    void end() {
        if (layer != null) shut();
    }

    private void shut() {
        layer = null;
        still();
        home.unregisterReceiver(news);
        BluetoothAdapter radio = radio();
        if (radio != null) for (Map.Entry<Integer, BluetoothProfile> one : ways.entrySet()) radio.closeProfileProxy(one.getKey(), one.getValue());
        ways.clear();
    }

    private void still() {
        try {
            BluetoothAdapter radio = radio();
            if (radio != null && radio.isDiscovering()) radio.cancelDiscovery();
        } catch (RuntimeException none) {
            // Without the leave nothing was begun.
        }
    }

    private void put(Tile t) {
        t.dress(home.look, home.u);
        home.put(layer.inside, t, 1920 - 700 + 48, y, 604, 80);
        layer.tiles.add(t);
        home.watch(layer, t);
        y += 94;
    }

    private void seek() {
        BluetoothAdapter radio = radio();
        if (radio == null || radio.isDiscovering()) return;
        if (!radio.startDiscovery()) home.note(home.say("blue-line"));
        seeks();
    }

    private void seeks() {
        BluetoothAdapter radio = radio();
        seek.state(radio != null && radio.isDiscovering() ? home.say("blue-seeks") : "");
    }

    /** What has no name is somebody's watch or lamp next door. */
    private void add(BluetoothDevice d) {
        String name = d.getName();
        if (name == null || name.trim().isEmpty() || shown.containsKey(d.getAddress())) return;
        BluetoothClass c = d.getBluetoothClass();
        int kind = c == null ? 0 : c.getMajorDeviceClass();
        Tile t = home.stay(name, kind == BluetoothClass.Device.Major.AUDIO_VIDEO ? R.drawable.sound : kind == BluetoothClass.Device.Major.PHONE ? R.drawable.phone : kind == BluetoothClass.Device.Major.PERIPHERAL ? R.drawable.sliders : R.drawable.blue, state(d), () -> pressed(d));
        shown.put(d.getAddress(), t);
        put(t);
    }

    private void pressed(BluetoothDevice d) {
        // To join a known one again is the right of the television's own page alone.
        if (d.getBondState() == BluetoothDevice.BOND_BONDED) {
            if (!on(d)) {
                home.note(home.say("blue-wake"));
                home.main.postDelayed(() -> {
                    if (layer != null && !on(d)) door();
                }, 6000);
            }
            return;
        }
        still();
        joins = d.getAddress();
        if (!d.createBond()) home.note(home.say("blue-failed"));
        states();
    }

    private void bond(BluetoothDevice d, int now) {
        add(d);
        states();
        if (!d.getAddress().equals(joins) || now == BluetoothDevice.BOND_BONDING) return;
        joins = "";
        home.note(home.say(now == BluetoothDevice.BOND_BONDED ? "blue-wake" : "blue-failed"));
    }

    private boolean on(BluetoothDevice d) {
        if (joined.contains(d.getAddress())) return true;
        for (BluetoothProfile way : ways.values()) try {
            if (way.getConnectionState(d) == BluetoothProfile.STATE_CONNECTED) return true;
        } catch (RuntimeException none) {
            // It does not say.
        }
        return false;
    }

    private String state(BluetoothDevice d) {
        int bond = d.getBondState();
        return home.say(bond == BluetoothDevice.BOND_BONDING ? "blue-joins" : bond == BluetoothDevice.BOND_BONDED ? on(d) ? "blue-on" : "blue-off" : "blue-new");
    }

    private void states() {
        BluetoothAdapter radio = radio();
        if (layer != null && radio != null) for (Map.Entry<String, Tile> one : shown.entrySet()) one.getValue().state(state(radio.getRemoteDevice(one.getKey())));
    }
}
