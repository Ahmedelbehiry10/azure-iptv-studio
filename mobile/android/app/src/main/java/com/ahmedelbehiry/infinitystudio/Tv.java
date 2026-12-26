package com.ahmedelbehiry.infinitystudio;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.MulticastSocket;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The televisions of the home: finds them, gives one of them the film, and is its remote. */
final class Tv {
    /** What a television is doing. `phase` is one of waiting, loading, playing, paused, stopped, ended. */
    static final class Now {
        String phase = "loading";
        double at, whole;
        int volume = -1;
    }

    /** One film on one television. */
    interface Screen {
        void act(String what, double value) throws IOException;

        Now now() throws IOException;

        void stop();
    }

    /** The television opened the film and does not know what it is packed in. */
    static final class Unknown extends IOException {
        Unknown() {
            super("format");
        }
    }

    static final class Film {
        String address, mime, title;
        boolean live;
        double at, whole;
    }

    static final class Device {
        String id, kind, name, ip, control, service, sound, soundService;
        int port, bits;
        InetAddress local;
        Set<String> takes = Set.of();
    }

    interface Ear {
        void tell(String event, String text);
    }

    private final Ear ear;
    private final ScheduledExecutorService hand = Executors.newSingleThreadScheduledExecutor();
    final Map<String, Device> seen = Collections.synchronizedMap(new LinkedHashMap<>());
    private final TvPage.Files files;
    private Relay relay;
    private Screen screen;
    private Film film;
    private Device on;
    private String token = "";
    private boolean started, moved;
    private int missed;
    private Now last = new Now();
    private volatile int turn;
    private volatile boolean busy;

    Tv(TvPage.Files files, Ear ear) {
        this.files = files;
        this.ear = ear;
        hand.scheduleWithFixedDelay(this::beat, 1000, 1000, TimeUnit.MILLISECONDS);
    }

    /** Whether a television has the film now. */
    boolean on() {
        return busy;
    }

    /* ---- finding them ---- */

    /** The addresses of this phone in homes: its Wi-Fi, a cable, or the hotspot that it gives itself. */
    static Map<InterfaceAddress, NetworkInterface> homes() throws SocketException {
        Map<InterfaceAddress, NetworkInterface> all = new LinkedHashMap<>();
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!n.isUp() || n.isLoopback() || n.isPointToPoint() || n.getName().matches("(?:tun|ppp|rmnet|ccmni|dummy|tap|wg).*")) continue;
            for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address && a.getAddress().isSiteLocalAddress()) all.put(a, n);
        }
        return all;
    }

    JSONArray find() throws IOException, JSONException {
        Map<InterfaceAddress, NetworkInterface> homes = homes();
        List<Device> got = Collections.synchronizedList(new ArrayList<>());
        ExecutorService many = Executors.newCachedThreadPool();
        try {
            for (Map.Entry<InterfaceAddress, NetworkInterface> h : homes.entrySet()) many.execute(() -> {
                try {
                    look(h.getKey(), h.getValue(), got, many);
                } catch (IOException | RuntimeException nothing) {
                    // This network lets nobody ask. The others may.
                }
            });
            Thread.sleep(3400);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            many.shutdownNow();
        }
        for (InterfaceAddress a : homes.keySet()) {
            Device d = new Device();
            d.kind = "browser";
            d.name = "متصفح التليفزيون";
            d.ip = "";
            d.local = a.getAddress();
            d.bits = a.getNetworkPrefixLength();
            got.add(d);
        }
        seen.clear();
        JSONArray out = new JSONArray();
        Set<String> names = new HashSet<>();
        for (Device d : new ArrayList<>(got)) {
            if ("browser".equals(d.kind) && !names.add("browser")) continue;
            // Two televisions of one model have one name.
            if (!"browser".equals(d.kind) && !names.add(d.kind + d.name)) d.name += " · " + d.ip.substring(d.ip.lastIndexOf('.') + 1);
            d.id = d.kind + ":" + d.ip + ":" + d.port;
            seen.put(d.id, d);
            out.put(new JSONObject().put("id", d.id).put("kind", d.kind).put("name", d.name));
        }
        return out;
    }

    static byte[] question(String service) {
        StringBuilder s = new StringBuilder("\0\0\0\0\0\1\0\0\0\0\0\0");
        for (String part : service.split("\\.")) s.append((char) part.length()).append(part);
        // An answer to this phone alone is asked for: "QU" in RFC 6762.
        return s.append("\0\0\u000c\u0080\1").toString().getBytes(StandardCharsets.ISO_8859_1);
    }

    private static void look(InterfaceAddress me, NetworkInterface card, List<Device> got, ExecutorService many) throws IOException {
        try (MulticastSocket s = new MulticastSocket(new InetSocketAddress(me.getAddress(), 0))) {
            s.setNetworkInterface(card);
            s.setTimeToLive(2);
            s.setSoTimeout(250);
            Map<String, Device> casts = new LinkedHashMap<>();
            Set<String> asked = new HashSet<>();
            byte[] room = new byte[32000];
            long end = System.nanoTime() + 2_600_000_000L, next = 0;
            for (int turns = 0; System.nanoTime() < end && !Thread.currentThread().isInterrupted(); ) {
                if (turns < 3 && System.nanoTime() >= next) {
                    turns++;
                    next = System.nanoTime() + 700_000_000L;
                    byte[] q = question("_googlecast._tcp.local");
                    s.send(new DatagramPacket(q, q.length, InetAddress.getByName("224.0.0.251"), 5353));
                    for (String st : new String[]{"urn:schemas-upnp-org:device:MediaRenderer:1", "urn:schemas-upnp-org:service:AVTransport:1", "ssdp:all"}) {
                        byte[] m = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: " + st + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII);
                        s.send(new DatagramPacket(m, m.length, InetAddress.getByName("239.255.255.250"), 1900));
                    }
                }
                DatagramPacket p = new DatagramPacket(room, room.length);
                try {
                    s.receive(p);
                } catch (SocketTimeoutException quiet) {
                    continue;
                }
                InetAddress who = p.getAddress();
                if (who.equals(me.getAddress()) || !Relay.near(who, me.getAddress(), me.getNetworkPrefixLength())) continue;
                byte[] b = java.util.Arrays.copyOf(p.getData(), p.getLength());
                String text = new String(b, 0, Math.min(b.length, 4000), StandardCharsets.ISO_8859_1);
                if (text.startsWith("HTTP/")) {
                    Matcher m = Pattern.compile("(?im)^location:\\s*(\\S+)").matcher(text);
                    if (!m.find() || asked.size() > 30 || !asked.add(m.group(1))) continue;
                    String at = m.group(1);
                    many.execute(() -> {
                        try {
                            Device d = Dlna.read(at, who.getHostAddress());
                            if (d == null) return;
                            d.local = me.getAddress();
                            synchronized (got) {
                                for (Device x : got) if (x.control.equals(d.control)) return;
                                got.add(d);
                            }
                        } catch (IOException | RuntimeException other) {
                            // Something else of the home that answers: a printer, a router.
                        }
                    });
                } else try {
                    for (Device d : answers(b)) {
                        Device had = casts.computeIfAbsent(d.id, k -> d);
                        if (d.port > 0) had.port = d.port;
                        if (d.name != null) had.name = d.name;
                        had.ip = who.getHostAddress();
                        had.local = me.getAddress();
                    }
                } catch (RuntimeException broken) {
                    // Not an answer that can be read.
                }
            }
            for (Device d : casts.values()) if (d.port > 0) {
                d.control = d.id;
                if (d.name == null) d.name = "Chromecast";
                got.add(d);
            }
        }
    }

    /** The Google Cast devices in an answer: RFC 1035, as much of it as is needed. */
    static List<Device> answers(byte[] b) {
        List<Device> all = new ArrayList<>();
        if (b.length < 12 || (b[2] & 128) == 0) return all;
        int[] at = {12};
        for (int i = 0; i < two(b, 4); i++) {
            name(b, at);
            at[0] += 4;
        }
        int count = two(b, 6) + two(b, 8) + two(b, 10);
        for (int i = 0; i < count && at[0] + 10 <= b.length; i++) {
            String who = name(b, at);
            int type = two(b, at[0]), size = two(b, at[0] + 8), from = at[0] + 10;
            at[0] = from + size;
            if (at[0] > b.length) break;
            if (!who.endsWith("._googlecast._tcp.local") || type != 33 && type != 16) continue;
            Device d = new Device();
            d.kind = "cast";
            d.id = who;
            if (type == 33 && size >= 7) d.port = two(b, from + 4);
            if (type == 16) for (int n = from; n < at[0]; ) {
                int len = b[n++] & 255;
                if (n + len > at[0]) break;
                String field = new String(b, n, len, StandardCharsets.UTF_8);
                n += len;
                if (field.startsWith("fn=")) d.name = field.substring(3, Math.min(field.length(), 90));
            }
            all.add(d);
        }
        return all;
    }

    private static int two(byte[] b, int at) {
        return (b[at] & 255) << 8 | b[at + 1] & 255;
    }

    private static String name(byte[] b, int[] at) {
        StringBuilder s = new StringBuilder();
        int p = at[0], end = -1;
        for (int i = 0; i < 65; i++) {
            int len = b[p++] & 255;
            if (len == 0) {
                at[0] = end < 0 ? p : end;
                return s.toString().toLowerCase(Locale.ROOT);
            }
            if ((len & 192) == 192) {
                if (end < 0) end = p + 1;
                p = (len & 63) << 8 | b[p] & 255;
                continue;
            }
            if (s.length() > 0) s.append('.');
            s.append(new String(b, p, len, StandardCharsets.UTF_8));
            p += len;
        }
        throw new IllegalArgumentException("name");
    }

    /* ---- giving it the film ---- */

    /** Called on any thread; what comes of it is told as "tv". */
    void play(String id, String token, String title, boolean live, double at, double whole, List<String> ways, Map<String, String> headers, Set<String> trusted) {
        int mine = ++turn;
        busy = true;
        hand.execute(() -> {
            if (mine != turn) return;
            Device d = seen.get(id);
            // A browser that already gave its code takes the next film as it is.
            boolean same = d != null && on == d && screen instanceof TvPage && ((TvPage) screen).paired();
            if (!same) end();
            this.token = token;
            started = moved = false;
            missed = 0;
            last = new Now();
            last.at = at;
            last.whole = whole;
            tell("", "loading");
            if (d == null) {
                over(mine, "away");
                return;
            }
            on = d;
            try {
                List<String> order = new ArrayList<>(ways);
                // A Chromecast and a browser want the list of parts. A DLNA television wants the stream.
                boolean parts = !"dlna".equals(d.kind);
                if (live) order.sort((a, b) -> Boolean.compare(a.endsWith(".m3u8") != parts, b.endsWith(".m3u8") != parts));
                Relay.Source source = Relay.find(order, live, headers, trusted);
                if (mine != turn) return;
                Film f = new Film();
                f.title = title;
                f.live = live;
                f.at = live ? 0 : at;
                f.whole = whole;
                f.mime = source.mime;
                film = f;
                if (same) {
                    f.address = relay.film(source);
                    ((TvPage) screen).change(f);
                    return;
                }
                if ("browser".equals(d.kind)) {
                    TvPage page = new TvPage(d, f, files);
                    relay = new Relay(d.local, "", page);
                    page.home = relay;
                    f.address = relay.film(source);
                    screen = page;
                    ear.tell("tv-code", new JSONObject().put("token", token).put("at", relay.base).put("code", page.code).toString());
                    return;
                }
                relay = new Relay(d.local, d.ip, null);
                f.address = relay.film(source);
                Screen made;
                try {
                    made = open(d, f);
                } catch (Unknown e) {
                    // Many a Chromecast plays what is inside an MKV when it is told that it is an MP4.
                    if (!"cast".equals(d.kind) || !f.mime.contains("matroska")) throw e;
                    f.mime = "video/mp4";
                    made = open(d, f);
                }
                if (mine != turn) {
                    made.stop();
                    return;
                }
                screen = made;
            } catch (IOException | JSONException | RuntimeException e) {
                if (mine != turn) return;
                String why = String.valueOf(e.getMessage());
                over(mine, why.matches("format|gone|refused|server|unasked|noanswer") ? why : "screen");
            }
        });
    }

    private Screen open(Device d, Film f) throws IOException {
        return "dlna".equals(d.kind) ? new Dlna(d, f, relay) : new Cast(d, f);
    }

    private void over(int mine, String why) {
        if (mine != turn) return;
        busy = false;
        tell(why, "stopped");
        end();
    }

    private void end() {
        Screen was = screen;
        Relay line = relay;
        screen = null;
        relay = null;
        on = null;
        if (was != null) was.stop();
        if (line != null) line.close();
    }

    void stop() {
        turn++;
        if (!busy) return;
        busy = false;
        hand.execute(this::end);
    }

    void close() {
        stop();
        hand.shutdown();
    }

    /* ---- the remote ---- */

    void act(String what, double value) {
        int mine = turn;
        hand.execute(() -> {
            if (mine != turn || screen == null) return;
            try {
                if ("louder".equals(what)) {
                    int v = Math.max(0, Math.min(100, (last.volume < 0 ? 30 : last.volume) + (int) Math.round(value)));
                    screen.act("volume", v);
                    last.volume = v;
                } else {
                    screen.act(what, value);
                    if ("seek".equals(what)) last.at = value;
                    if ("play".equals(what)) last.phase = "playing";
                    if ("pause".equals(what)) last.phase = "paused";
                }
                tell("", last.phase);
            } catch (IOException | RuntimeException refused) {
                ear.tell("tv-refused", what);
            }
        });
    }

    private void beat() {
        try {
            if (screen == null) return;
            int mine = turn;
            Now n;
            try {
                n = screen.now();
                missed = 0;
            } catch (Unknown e) {
                over(mine, "format");
                return;
            } catch (IOException | RuntimeException e) {
                if (++missed >= 6) over(mine, "lost");
                return;
            }
            if (mine != turn) return;
            if (n.whole <= 0) n.whole = film.whole;
            if (n.volume < 0) n.volume = last.volume;
            boolean out = "stopped".equals(n.phase) || "ended".equals(n.phase);
            // Some say only "stopped" when the film is over, and forget where they were.
            if (out) n.at = Math.max(n.at, last.at);
            if ("stopped".equals(n.phase) && !film.live && n.whole > 60 && n.at >= n.whole - Math.max(15, n.whole * .02)) n.phase = "ended";
            if ("playing".equals(n.phase)) started = true;
            last = n;
            // The page in a browser stays, and waits for the next film.
            boolean done = out && !(screen instanceof TvPage && "ended".equals(n.phase));
            if (done) busy = false;
            tell("", n.phase);
            if (done) end();
        } catch (RuntimeException e) {
            // The next beat tries again.
        }
    }

    private void tell(String error, String phase) {
        try {
            ear.tell("tv", new JSONObject().put("token", token).put("t", last.at).put("d", film != null && film.live ? 0 : Math.max(0, last.whole)).put("b", 0).put("v", last.volume).put("playing", "playing".equals(phase)).put("want", !"paused".equals(phase)).put("wait", error.isEmpty() && ("loading".equals(phase) || "waiting".equals(phase)))
                    .put("started", started).put("ended", "ended".equals(phase)).put("gone", "stopped".equals(phase)).put("error", error).put("name", on == null ? "" : on.name).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
