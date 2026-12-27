package com.ahmedelbehiry.infinitystudio;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** A page for the browser of a television that knows neither of the other ways. The person types its short address there, and a code. */
final class TvPage implements Tv.Screen, Relay.Page {
    /** The files of the page, from inside the app. */
    interface Files {
        byte[] read(String name) throws IOException;
    }

    private static final String TOP = "<!doctype html><html><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><title>Infinity Studio</title><body style=\"background:#0b0806;color:#fff;font:28px sans-serif;margin:4%\">";
    final String code = String.format(Locale.ROOT, "%06d", new SecureRandom().nextInt(1000000));
    volatile Relay home;
    private final Tv.Device d;
    private final Files files;
    private final String token = "/" + Relay.word(16) + "/";
    private final Map<String, Integer> tries = new HashMap<>();
    private JSONArray orders = new JSONArray();
    private volatile Tv.Film f;
    private volatile boolean broken;
    private volatile long heard;
    private volatile Tv.Now now;
    private int wrong;

    TvPage(Tv.Device d, Tv.Film f, Files files) {
        this.d = d;
        this.f = f;
        this.files = files;
        now = new Tv.Now();
        now.phase = "waiting";
    }

    boolean paired() {
        return home != null && !home.guest.isEmpty() && System.currentTimeMillis() - heard < 20000;
    }

    synchronized void change(Tv.Film next) {
        f = next;
        broken = false;
        now = new Tv.Now();
        orders = new JSONArray();
        try {
            orders.put(new JSONObject().put("load", next.address).put("at", next.at).put("list", Relay.HLS.equals(next.mime)));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private static void html(OutputStream out, int status, String body) throws IOException {
        Relay.say(out, status, "text/html; charset=utf-8", (TOP + body + "</body></html>").getBytes(StandardCharsets.UTF_8), Map.of("X-Content-Type-Options", "nosniff", "Referrer-Policy", "no-referrer"), false);
    }

    @Override
    public boolean serve(Relay.Ask ask, OutputStream out) throws IOException {
        Relay h = home;
        if (h == null) return false;
        String at = h.base.substring(7);
        // Another site in the browser of someone at home must not speak for them.
        if (!ask.host.equals(at) || !ask.origin.isEmpty() && !ask.origin.equals(h.base)) return false;
        if (!Relay.near(InetAddress.getByName(ask.peer), d.local, d.bits)) return false;
        boolean post = "POST".equals(ask.method), get = "GET".equals(ask.method);
        if (get && "/".equals(ask.path)) {
            html(out, 200, "<h1>Infinity Studio</h1><form method=post action=/pair><label>Code &middot; الرمز <input name=code maxlength=6 inputmode=numeric autofocus style=\"font-size:32px;width:6em\"></label> <button style=\"font-size:28px\">OK</button></form>");
            return true;
        }
        if (post && "/pair".equals(ask.path)) {
            synchronized (this) {
                int n = tries.merge(ask.peer, 1, Integer::sum);
                if (!h.guest.isEmpty() && !h.guest.equals(ask.peer) || n > 8 || wrong > 40) {
                    html(out, 429, "<h1>Closed &middot; مغلق</h1>");
                    return true;
                }
                if (!new String(ask.body, StandardCharsets.UTF_8).replaceAll("\\D", "").equals(code)) {
                    wrong++;
                    html(out, 403, "<h1>Wrong code &middot; رمز غير صحيح</h1><a style=\"color:#fff\" href=\"/\">Back &middot; رجوع</a>");
                    return true;
                }
                h.guest = ask.peer;
                heard = System.currentTimeMillis();
                now.phase = "loading";
            }
            Relay.say(out, 303, "text/plain", new byte[0], Map.of("Location", token + "watch"), false);
            return true;
        }
        if (!ask.path.startsWith(token) || !h.guest.equals(ask.peer)) return false;
        String what = ask.path.substring(token.length());
        if (post && "ready".equals(what)) {
            Relay.say(out, 200, "text/plain", new byte[0], Map.of(), false);
            return true;
        }
        if (post && "state".equals(what)) {
            Relay.say(out, 200, "application/json", state(new String(ask.body, StandardCharsets.UTF_8)).getBytes(StandardCharsets.UTF_8), Map.of(), false);
            return true;
        }
        if (get && "watch".equals(what)) {
            JSONObject set = new JSONObject();
            try {
                set.put("url", f.address).put("at", Math.max(f.at, now.at)).put("list", Relay.HLS.equals(f.mime)).put("text", "");
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
            html(out, 200, "<video id=v controls autoplay playsinline crossorigin=anonymous style=\"background:#000;position:fixed;inset:0;top:0;left:0;width:100%;height:100%;object-fit:contain\"></video><p id=msg style=\"position:fixed;left:4%;bottom:6%\"></p><script src=hls.js></script><script>window.AZURE=" + set.toString().replace("<", "\\u003c") + "</script><script src=page.js></script>");
            return true;
        }
        if (get && ("hls.js".equals(what) || "page.js".equals(what))) {
            Relay.say(out, 200, "application/javascript; charset=utf-8", files.read("hls.js".equals(what) ? "hls.min.js" : "tv-page.js"), Map.of(), false);
            return true;
        }
        // The film itself is given out by the relay.
        return false;
    }

    private synchronized String state(String body) {
        Map<String, String> q = new HashMap<>();
        for (String one : body.split("&")) {
            int k = one.indexOf('=');
            if (k > 0) q.put(one.substring(0, k), one.substring(k + 1));
        }
        String back = orders.toString();
        boolean loading = back.contains("\"load\"");
        orders = new JSONArray();
        heard = System.currentTimeMillis();
        if (loading) return back;
        if ("1".equals(q.get("error"))) broken = true;
        Tv.Now n = new Tv.Now();
        n.phase = "1".equals(q.get("ended")) ? "ended" : "1".equals(q.get("paused")) ? "paused" : "1".equals(q.get("busy")) ? "loading" : "playing";
        n.at = number(q.get("p"));
        n.whole = number(q.get("d"));
        n.volume = (int) number(q.get("v"));
        now = n;
        return back;
    }

    private static double number(String s) {
        return s != null && s.matches("\\d{1,9}(?:\\.\\d+)?(?:e-?\\d{1,2})?") ? Double.parseDouble(s) : 0;
    }

    @Override
    public synchronized void act(String what, double value) throws IOException {
        if (!paired()) throw new IOException("over");
        try {
            orders.put(new JSONObject().put(what, "play".equals(what) || "pause".equals(what) ? 1 : value));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    @Override
    public Tv.Now now() throws IOException {
        if (broken) throw new Tv.Unknown();
        if (home != null && !home.guest.isEmpty() && System.currentTimeMillis() - heard > 15000) throw new IOException("over");
        Tv.Now n = new Tv.Now();
        n.phase = now.phase;
        n.at = now.at;
        n.whole = now.whole;
        n.volume = now.volume;
        return n;
    }

    @Override
    public void stop() {
        // The page finds the phone gone, and the film with it.
    }
}
