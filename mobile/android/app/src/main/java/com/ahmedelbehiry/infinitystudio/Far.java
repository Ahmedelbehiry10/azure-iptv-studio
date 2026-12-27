package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.ArrayDeque;
import java.util.Base64;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** This phone as the remote of the televisions of its home. */
final class Far {
    private static Far only;
    private final Context app;
    private final SharedPreferences store;
    private final Map<String, JSONObject> homes = new LinkedHashMap<>();
    private final Map<String, JSONObject> found = new ConcurrentHashMap<>();
    private final ExecutorService out = Executors.newSingleThreadExecutor(), ways = Executors.newCachedThreadPool();
    private final ScheduledExecutorService clock = Executors.newSingleThreadScheduledExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final BlockingQueue<JSONObject> gave = new ArrayBlockingQueue<>(4);
    private volatile Player.Ear ear;
    private Wire line;
    private String to = "", trying = "";

    static synchronized Far of(Context any) {
        if (only == null) only = new Far(any.getApplicationContext());
        return only;
    }

    private Far(Context app) {
        this.app = app;
        store = app.getSharedPreferences("far", Context.MODE_PRIVATE);
        if (store.getString("id", "").isEmpty()) store.edit().putString("id", Hub.name()).apply();
        String kept = store.getString("homes", "");
        if (!kept.isEmpty()) try {
            JSONArray list = new JSONArray(Accounts.unlock(kept));
            for (int i = 0; i < list.length(); i++) homes.put(list.getJSONObject(i).getString("id"), list.getJSONObject(i));
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException lost) {
            // The lock of this phone is new, so it joins its televisions again.
        }
        clock.scheduleWithFixedDelay(() -> tell("{\"op\":\"ping\"}"), 5, 5, TimeUnit.SECONDS);
    }

    void ear(Player.Ear ear) {
        this.ear = ear;
    }

    private void event(String name, String text) {
        Player.Ear e = ear;
        if (e != null) e.tell(name, text);
    }

    private void state(String home, boolean on, String name, String why) {
        try {
            JSONObject x = new JSONObject().put("home", home).put("on", on);
            if (name != null) x.put("name", name);
            if (why != null) x.put("why", why);
            event("home", x.toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void keep() {
        try {
            store.edit().putString("homes", Accounts.lock(new JSONArray(homes.values()).toString())).apply();
        } catch (GeneralSecurityException | IOException lost) {
            // They stay until the app is started again.
        }
    }

    /* ---- looking round ---- */

    /** Asks the network who is there, for this long. Android tells the address of one at a time. */
    private void look(int ms, String wanted) {
        NsdManager net = app.getSystemService(NsdManager.class);
        if (net != null) synchronized (found) {
            look(net, ms, wanted);
        }
    }

    private void look(NsdManager net, int ms, String wanted) {
        found.clear();
        Object bell = new Object();
        Deque<NsdServiceInfo> all = new ArrayDeque<>();
        boolean[] busy = {false};
        NsdManager.DiscoveryListener who = new NsdManager.DiscoveryListener() {
            private void next() {
                NsdServiceInfo one;
                synchronized (all) {
                    if (busy[0] || (one = all.poll()) == null) return;
                    busy[0] = true;
                }
                try {
                    resolve(net, one, () -> {
                        synchronized (all) {
                            busy[0] = false;
                        }
                        synchronized (bell) {
                            bell.notifyAll();
                        }
                        next();
                    });
                } catch (RuntimeException refused) {
                    synchronized (all) {
                        busy[0] = false;
                    }
                }
            }

            @Override
            public void onServiceFound(NsdServiceInfo it) {
                synchronized (all) {
                    all.add(it);
                }
                next();
            }

            @Override
            public void onServiceLost(NsdServiceInfo it) {
            }

            @Override
            public void onDiscoveryStarted(String type) {
            }

            @Override
            public void onDiscoveryStopped(String type) {
            }

            @Override
            public void onStartDiscoveryFailed(String type, int why) {
            }

            @Override
            public void onStopDiscoveryFailed(String type, int why) {
            }
        };
        try {
            net.discoverServices(Hub.TYPE, NsdManager.PROTOCOL_DNS_SD, who);
            long end = System.currentTimeMillis() + ms;
            synchronized (bell) {
                for (long left; (left = end - System.currentTimeMillis()) > 0 && !(wanted != null && found.containsKey(wanted)); ) bell.wait(left);
            }
        } catch (InterruptedException over) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException refused) {
            return;
        }
        try {
            net.stopServiceDiscovery(who);
        } catch (IllegalArgumentException none) {
            // It never began.
        }
    }

    @SuppressWarnings("deprecation")
    private void resolve(NsdManager net, NsdServiceInfo one, Runnable then) {
        net.resolveService(one, new NsdManager.ResolveListener() {
            @Override
            public void onResolveFailed(NsdServiceInfo it, int why) {
                then.run();
            }

            @Override
            public void onServiceResolved(NsdServiceInfo it) {
                byte[] id = it.getAttributes().get("id"), name = it.getAttributes().get("name");
                String who = id == null ? "" : new String(id, StandardCharsets.UTF_8);
                if (who.matches("[0-9a-f]{12}") && it.getHost() != null) try {
                    found.put(who, new JSONObject().put("id", who).put("name", name == null ? "التليفزيون" : new String(name, StandardCharsets.UTF_8)).put("host", it.getHost().getHostAddress()).put("port", it.getPort()));
                } catch (JSONException impossible) {
                    throw new IllegalStateException(impossible);
                }
                then.run();
            }
        });
    }

    private static JSONObject shown(JSONObject h, boolean known, boolean here) throws JSONException {
        return new JSONObject().put("id", h.getString("id")).put("name", h.optString("name")).put("known", known).put("here", here);
    }

    JSONArray homes(boolean look) throws JSONException {
        if (look) look(2800, null);
        JSONArray list = new JSONArray();
        synchronized (homes) {
            for (JSONObject h : homes.values()) list.put(shown(h, true, found.containsKey(h.getString("id")) || on(h.getString("id"))));
            for (JSONObject h : found.values()) if (!homes.containsKey(h.getString("id"))) list.put(shown(h, false, true));
        }
        return list;
    }

    /* ---- the first meeting ---- */

    private Wire dial(String host, int port) throws IOException {
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(host, port), 3500);
            return new Wire(s);
        } catch (IOException | RuntimeException none) {
            s.close();
            throw new Wire.No("line");
        }
    }

    JSONObject pair(JSONObject ask) throws IOException, JSONException {
        String code = ask.getString("code"), host;
        int port = Wire.PORT;
        if (!code.matches("\\d{4}")) throw new Wire.No("code");
        if (ask.has("home")) {
            JSONObject h = found.get(ask.getString("home"));
            if (h == null) {
                look(2800, ask.getString("home"));
                h = found.get(ask.getString("home"));
            }
            if (h == null) throw new Wire.No("line");
            host = h.getString("host");
            port = h.getInt("port");
        } else {
            String at = ask.getString("at").trim();
            if (!at.matches("(?:10|127|172|192)(?:\\.\\d{1,3}){3}(?::\\d{2,5})?")) throw new Wire.No("address");
            String[] two = at.split(":");
            host = two[0];
            if (two.length > 1) port = Integer.parseInt(two[1]);
            if (port > 65535) throw new Wire.No("address");
        }
        Wire w = dial(host, port);
        JSONObject made;
        try {
            w.call(store.getString("id", ""), Hub.called(app), null, code);
            made = new JSONObject().put("id", w.id).put("name", w.name).put("key", Base64.getEncoder().encodeToString(w.kept)).put("host", host).put("port", port);
        } catch (IOException | JSONException | RuntimeException no) {
            w.close();
            throw no;
        }
        synchronized (homes) {
            homes.put(w.id, made);
            keep();
        }
        take(w);
        return shown(made, true, true);
    }

    /* ---- the line ---- */

    private synchronized boolean on(String home) {
        return line != null && to.equals(home);
    }

    /** Goes to a television that is known. The page hears what came of it. */
    void open(String home) {
        JSONObject h;
        synchronized (homes) {
            h = homes.get(home);
        }
        if (h == null) {
            state(home, false, null, "gone");
            return;
        }
        synchronized (this) {
            if (on(home)) {
                state(home, true, h.optString("name"), null);
                return;
            }
            if (trying.equals(home)) return;
            trying = home;
        }
        ways.execute(() -> {
            try {
                Wire w = null;
                try {
                    w = call(h, h.optString("host"), h.optInt("port", Wire.PORT));
                } catch (IOException moved) {
                    if ("gone".equals(moved.getMessage())) throw moved;
                }
                if (w == null) {
                    look(2500, home);
                    JSONObject now = found.get(home);
                    if (now == null) throw new Wire.No("line");
                    w = call(h, now.getString("host"), now.getInt("port"));
                    synchronized (homes) {
                        h.put("host", now.getString("host")).put("port", now.getInt("port"));
                    }
                }
                synchronized (homes) {
                    if (!w.name.isEmpty()) h.put("name", w.name);
                    keep();
                }
                synchronized (this) {
                    // The person went elsewhere meanwhile.
                    if (!trying.equals(home)) {
                        w.close();
                        return;
                    }
                }
                take(w);
            } catch (IOException | JSONException | RuntimeException no) {
                boolean gone = "gone".equals(no.getMessage());
                if (gone) synchronized (homes) {
                    homes.remove(home);
                    keep();
                }
                state(home, false, null, gone ? "gone" : "line");
            } finally {
                synchronized (this) {
                    if (trying.equals(home)) trying = "";
                }
            }
        });
    }

    private Wire call(JSONObject h, String host, int port) throws IOException {
        Wire w = dial(host, port);
        try {
            w.call(store.getString("id", ""), Hub.called(app), Base64.getDecoder().decode(h.optString("key")), null);
            // Another television may have taken the address. It does not know the key, but its number is looked at too.
            if (!w.id.equals(h.optString("id"))) throw new Wire.No("line");
            return w;
        } catch (IOException | RuntimeException no) {
            w.close();
            if ("gone".equals(no.getMessage())) {
                // Another television at this address does not know this phone either. That is no reason to forget the right one.
                Wire who = dial(host, port);
                try {
                    who.look(store.getString("id", ""));
                    if (!who.id.equals(h.optString("id"))) throw new Wire.No("line");
                } finally {
                    who.close();
                }
            }
            throw no;
        }
    }

    private void take(Wire w) throws IOException {
        w.patience(17000);
        Wire old;
        synchronized (this) {
            old = line;
            line = w;
            to = w.id;
        }
        if (old != null) old.close();
        ways.execute(() -> {
            try {
                while (true) hear(w.read());
            } catch (IOException | RuntimeException over) {
                w.close();
                boolean mine;
                synchronized (this) {
                    mine = line == w;
                    if (mine) line = null;
                }
                if (mine) {
                    state(w.id, false, null, null);
                    main.post(() -> FarService.hide(app));
                }
            }
        });
        state(w.id, true, w.name, null);
    }

    private void hear(JSONObject x) {
        String op = x.optString("op");
        if ("ping".equals(op)) return;
        if ("gave".equals(op)) {
            gave.offer(x);
            return;
        }
        if ("state".equals(op) || "away".equals(op)) main.post(() -> FarService.follow(app, x));
        event("home-said", x.toString());
    }

    void close() {
        Wire w;
        synchronized (this) {
            w = line;
            line = null;
            trying = "";
        }
        if (w != null) ways.execute(w::close);
        FarService.hide(app);
    }

    void part(String home) {
        boolean open = on(home);
        synchronized (homes) {
            homes.remove(home);
            keep();
        }
        if (!open) return;
        tell("{\"op\":\"part\"}");
        out.execute(() -> main.post(this::close));
    }

    void tell(String text) {
        Wire w;
        synchronized (this) {
            w = line;
        }
        if (w == null) return;
        out.execute(() -> {
            try {
                w.send(new JSONObject(text));
            } catch (IOException gone) {
                w.close();
            } catch (JSONException broken) {
                // Not a letter of the page.
            }
        });
    }

    void act(String cmd, String name, Object v) {
        try {
            JSONObject x = new JSONObject().put("op", "do").put("cmd", cmd);
            if (name != null) x.put(name, v);
            tell(x.toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** The locked things of this phone go to the television of the person, from lock to lock. The page sees none of them. */
    JSONObject give(JSONArray what) throws IOException, JSONException {
        JSONObject x = new JSONObject().put("op", "give");
        for (int i = 0; i < what.length(); i++) switch (what.getString(i)) {
            case "accounts":
                x.put("accounts", Accounts.of(app).whole());
                break;
            case "mind": {
                String key = new Mind(app).key();
                if (!key.isEmpty()) x.put("mind", key);
                else if (what.length() == 1) throw new IOException("none");
                break;
            }
            case "cloud": {
                JSONObject c = new Cloud(app).whole();
                if (c != null) x.put("cloud", c);
                break;
            }
            default:
        }
        gave.clear();
        synchronized (this) {
            if (line == null) throw new IOException("line");
        }
        tell(x.toString());
        try {
            JSONObject back = gave.poll(20, TimeUnit.SECONDS);
            if (back == null || back.has("error")) throw new IOException("line");
            return new JSONObject().put("ids", back.optJSONObject("ids") == null ? new JSONObject() : back.getJSONObject("ids"));
        } catch (InterruptedException over) {
            Thread.currentThread().interrupt();
            throw new IOException("line");
        }
    }
}
