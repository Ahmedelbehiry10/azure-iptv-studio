package com.ahmedelbehiry.infinitystudio;

import android.annotation.SuppressLint;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.cert.X509Certificate;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

/** A Chromecast, or a television with Google Cast in it, spoken to in its own words without the services of Google. */
final class Cast implements Tv.Screen {
    private static final String NS = "urn:x-cast:com.google.cast.", APP = "CC1AD845", ALL = "receiver-0";
    private final String me = "sender-" + Relay.word(8);
    private final Tv.Film f;
    private final SSLSocket line;
    private final CountDownLatch begun = new CountDownLatch(1);
    /** Writing never waits for the thread that reads: a key of the remote may be pressed on any of them. */
    private final ExecutorService pen = Executors.newSingleThreadExecutor();
    private volatile String room = "", phase = "loading", why = "";
    private volatile boolean shut, over;
    private volatile int session = -1, volume = -1, serial = 10;
    private volatile double at, whole;
    private volatile long told;

    /** A Chromecast signs its own certificate, so there is no authority to ask. It is reached only inside the home, and it only gets a film. */
    @SuppressLint("CustomX509TrustManager")
    private static final class Any implements X509TrustManager {
        @Override
        @SuppressLint("TrustAllX509TrustManager")
        public void checkClientTrusted(X509Certificate[] chain, String type) {}

        @Override
        @SuppressLint("TrustAllX509TrustManager")
        public void checkServerTrusted(X509Certificate[] chain, String type) {}

        @Override
        public X509Certificate[] getAcceptedIssuers() {
            return new X509Certificate[0];
        }
    }

    Cast(Tv.Device d, Tv.Film f) throws IOException {
        this.f = f;
        Socket plain = new Socket();
        try {
            plain.connect(new InetSocketAddress(d.ip, d.port), 5000);
            SSLContext safe = SSLContext.getInstance("TLS");
            safe.init(null, new TrustManager[]{new Any()}, null);
            line = (SSLSocket) safe.getSocketFactory().createSocket(plain, d.ip, d.port, true);
            line.setSoTimeout(20000);
            line.startHandshake();
        } catch (GeneralSecurityException e) {
            plain.close();
            throw new IOException("screen", e);
        } catch (IOException | RuntimeException e) {
            plain.close();
            throw e;
        }
        Thread ear = new Thread(this::hear, "cast");
        ear.setDaemon(true);
        ear.start();
        try {
            say(ALL, "tp.connection", new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
            say(ALL, "receiver", new JSONObject().put("type", "LAUNCH").put("appId", APP).put("requestId", 1));
            for (int i = 0; i < 25 && !begun.await(1, TimeUnit.SECONDS) && !shut; i++) if (i % 4 == 3) say(ALL, "tp.heartbeat", new JSONObject().put("type", "PING"));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        if (session >= 0 && why.isEmpty()) return;
        close();
        if ("format".equals(why)) throw new Tv.Unknown();
        throw new IOException("noanswer");
    }

    /* ---- the words of it: one message is a length and a small protobuf ---- */

    private static void number(ByteArrayOutputStream out, int n) {
        for (; n >= 128 || n < 0; n >>>= 7) out.write(n & 127 | 128);
        out.write(n);
    }

    static byte[] pack(String from, String to, String ns, String body) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(8);
        out.write(0);
        int[] keys = {2, 3, 4};
        String[] words = {from, to, ns};
        for (int i = 0; i < 3; i++) text(out, keys[i], words[i]);
        out.write(40);
        out.write(0);
        text(out, 6, body);
        byte[] b = out.toByteArray(), all = new byte[b.length + 4];
        for (int i = 0; i < 4; i++) all[i] = (byte) (b.length >> 24 - i * 8);
        System.arraycopy(b, 0, all, 4, b.length);
        return all;
    }

    private static void text(ByteArrayOutputStream out, int key, String s) {
        byte[] b = s.getBytes(StandardCharsets.UTF_8);
        out.write(key * 8 + 2);
        number(out, b.length);
        out.write(b, 0, b.length);
    }

    /** The fields of a message that are words, by their numbers. */
    static String[] unpack(byte[] b) throws IOException {
        String[] all = new String[16];
        int[] at = {0};
        while (at[0] < b.length) {
            int code = read(b, at), key = code >> 3, kind = code & 7;
            if (kind == 0) {
                read(b, at);
                continue;
            }
            if (kind != 2) throw new IOException("cast");
            int n = read(b, at);
            if (n < 0 || at[0] + n > b.length) throw new IOException("cast");
            if (key < 16) all[key] = new String(b, at[0], n, StandardCharsets.UTF_8);
            at[0] += n;
        }
        return all;
    }

    private static int read(byte[] b, int[] at) throws IOException {
        int n = 0;
        for (int i = 0; i < 5 && at[0] < b.length; i++) {
            int x = b[at[0]++];
            n |= (x & 127) << 7 * i;
            if ((x & 128) == 0) return n;
        }
        throw new IOException("cast");
    }

    private void say(String to, String ns, JSONObject what) {
        byte[] b = pack(me, to, NS + ns, what.toString());
        try {
            pen.execute(() -> {
                try {
                    OutputStream out = line.getOutputStream();
                    out.write(b);
                    out.flush();
                } catch (IOException e) {
                    close();
                }
            });
        } catch (java.util.concurrent.RejectedExecutionException closed) {
            // Nobody listens any more.
        }
    }

    private void hear() {
        try {
            DataInputStream in = new DataInputStream(line.getInputStream());
            while (!shut) {
                int size = in.readInt();
                if (size < 0 || size > 1 << 20) break;
                byte[] b = new byte[size];
                in.readFully(b);
                String[] m = unpack(b);
                if (m[6] != null && m[4] != null && m[2] != null) hear(m[2], m[4], new JSONObject(m[6]));
            }
        } catch (IOException | JSONException | RuntimeException gone) {
            // Told below.
        }
        close();
        begun.countDown();
    }

    private void hear(String from, String ns, JSONObject m) throws JSONException {
        String type = m.optString("type");
        if (ns.equals(NS + "tp.heartbeat") && "PING".equals(type)) say(from, "tp.heartbeat", new JSONObject().put("type", "PONG"));
        if ("LOAD_FAILED".equals(type)) end("format");
        if ("LAUNCH_ERROR".equals(type) || "LOAD_CANCELLED".equals(type) && session < 0) end("noanswer");
        if ("CLOSE".equals(type) && from.equals(room)) over = true;
        if ("RECEIVER_STATUS".equals(type) && m.optJSONObject("status") != null) {
            JSONObject s = m.getJSONObject("status"), v = s.optJSONObject("volume");
            if (v != null && v.has("level")) volume = (int) Math.round(v.getDouble("level") * 100);
            JSONArray apps = s.optJSONArray("applications");
            String mine = "";
            for (int i = 0; apps != null && i < apps.length(); i++) if (APP.equals(apps.getJSONObject(i).optString("appId"))) mine = apps.getJSONObject(i).optString("transportId");
            if (!room.isEmpty() && !mine.equals(room) && session >= 0) over = true;
            if (room.isEmpty() && !mine.isEmpty()) {
                room = mine;
                say(room, "tp.connection", new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
                JSONObject film = new JSONObject().put("contentId", f.address).put("contentType", f.mime).put("streamType", f.live ? "LIVE" : "BUFFERED").put("metadata", new JSONObject().put("metadataType", 0).put("title", f.title));
                if (!f.live && f.whole > 0) film.put("duration", f.whole);
                say(room, "media", new JSONObject().put("type", "LOAD").put("requestId", 2).put("autoplay", true).put("currentTime", f.at).put("media", film));
            }
        }
        JSONArray all = "MEDIA_STATUS".equals(type) ? m.optJSONArray("status") : null;
        // What comes late does not bring a film back that is over.
        if (over || all == null || all.length() == 0) return;
        JSONObject s = all.getJSONObject(0);
        String state = s.optString("playerState"), idle = s.optString("idleReason");
        if ("ERROR".equals(idle)) {
            end("format");
            return;
        }
        if ("IDLE".equals(state) && session >= 0 && !idle.isEmpty()) {
            // First how it ended, then that it did: another thread reads both.
            if ("FINISHED".equals(idle)) phase = "ended";
            over = true;
        }
        if (s.has("currentTime")) {
            at = s.getDouble("currentTime");
            told = System.currentTimeMillis();
        }
        JSONObject film = s.optJSONObject("media");
        if (film != null && film.optDouble("duration", 0) > 0) whole = film.getDouble("duration");
        if ("PLAYING".equals(state) || "PAUSED".equals(state) || "BUFFERING".equals(state)) {
            phase = "PLAYING".equals(state) ? "playing" : "PAUSED".equals(state) ? "paused" : "loading";
            session = s.getInt("mediaSessionId");
            begun.countDown();
        }
    }

    private void end(String why) {
        this.why = why;
        begun.countDown();
    }

    private void close() {
        shut = true;
        pen.shutdown();
        try {
            line.close();
        } catch (IOException ignored) {
            // It is shut either way.
        }
    }

    private void ask(String type, String key, Object value) throws JSONException {
        JSONObject m = new JSONObject().put("type", type).put("mediaSessionId", session).put("requestId", ++serial);
        if (key != null) m.put(key, value);
        say(room, "media", m);
    }

    @Override
    public void act(String what, double value) throws IOException {
        if (shut) throw new IOException("over");
        try {
            switch (what) {
                case "play" -> ask("PLAY", null, null);
                case "pause" -> ask("PAUSE", null, null);
                case "seek" -> {
                    ask("SEEK", "currentTime", value);
                    at = value;
                    told = System.currentTimeMillis();
                }
                case "volume" -> {
                    say(ALL, "receiver", new JSONObject().put("type", "SET_VOLUME").put("requestId", ++serial).put("volume", new JSONObject().put("level", value / 100)));
                    volume = (int) Math.round(value);
                }
                default -> throw new IOException("op");
            }
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    @Override
    public Tv.Now now() throws IOException {
        if ("format".equals(why)) throw new Tv.Unknown();
        if (shut && !over) throw new IOException("over");
        Tv.Now n = new Tv.Now();
        n.phase = over ? "ended".equals(phase) ? "ended" : "stopped" : phase;
        n.at = at + ("playing".equals(n.phase) && !f.live ? (System.currentTimeMillis() - told) / 1000.0 : 0);
        n.whole = whole;
        n.volume = volume;
        if (!over) try {
            say(ALL, "tp.heartbeat", new JSONObject().put("type", "PING"));
            JSONObject ask = new JSONObject().put("type", "GET_STATUS").put("requestId", ++serial);
            say(room, "media", ask);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        return n;
    }

    @Override
    public void stop() {
        if (!shut) try {
            if (session >= 0 && !over) ask("STOP", null, null);
            // The words above go out before the line is shut.
            pen.shutdown();
            if (!pen.awaitTermination(2, TimeUnit.SECONDS)) pen.shutdownNow();
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        close();
    }
}
