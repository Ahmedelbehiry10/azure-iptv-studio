package com.ahmedelbehiry.infinitystudio;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Hands the film from its server to one television on the home network. The television never learns the address of the subscription. */
final class Relay {
    /** A film that was asked for once, so that it is known to be there and what it is packed in. */
    static final class Source {
        final String address, mime;
        final boolean live;
        final Map<String, String> headers;
        final Set<String> trusted;

        Source(String address, String mime, boolean live, Map<String, String> headers, Set<String> trusted) {
            this.address = address;
            this.mime = mime;
            this.live = live;
            this.headers = headers;
            this.trusted = trusted;
        }

        boolean list() {
            return HLS.equals(mime);
        }
    }

    static final class Ask {
        String method, path, host = "", origin = "", range = "", peer = "";
        boolean dlna;
        byte[] body = new byte[0];
    }

    /** The page for the browser of a television. Answers true when the question was for it. */
    interface Page {
        boolean serve(Ask ask, OutputStream out) throws IOException;
    }

    static final String HLS = "application/vnd.apple.mpegurl";
    private static final int MOST = 4500;
    private static final SecureRandom LUCK = new SecureRandom();
    private static final Pattern INSIDE = Pattern.compile("URI=\"([^\"]+)\"");

    final String base;
    /** What stands before the names that are given out. It is `base`, but the page of this app comes in through a door of its own. */
    volatile String front;
    /** The only device that gets an answer. Empty until a browser has given its code. */
    volatile String guest;
    /** When the television last asked for the film. */
    volatile long asked;
    private final ServerSocket door;
    private final Page page;
    private final String prefix = "/" + word(18) + "/";
    private final Map<String, String> tickets = new LinkedHashMap<>(), known = new HashMap<>();
    private final Set<Socket> open = ConcurrentHashMap.newKeySet();
    private final ExecutorService hands = Executors.newCachedThreadPool();
    private volatile Source source;
    private volatile boolean shut;

    Relay(InetAddress local, String guest, Page page) throws IOException {
        this.guest = guest;
        this.page = page;
        ServerSocket made = null;
        // A person types the address of the page with the remote of the television: a short one, when it is free.
        if (page != null) for (int port : new int[]{8080, 8088, 8800}) try {
            made = bind(local, port);
            break;
        } catch (IOException taken) {
            // The next one.
        }
        door = made == null ? bind(local, 0) : made;
        base = "http://" + local.getHostAddress() + ":" + door.getLocalPort();
        front = base;
        hands.execute(() -> {
            while (!shut) try {
                Socket s = door.accept();
                hands.execute(() -> hold(s));
            } catch (IOException | RuntimeException over) {
                if (door.isClosed()) return;
            }
        });
    }

    private static ServerSocket bind(InetAddress local, int port) throws IOException {
        ServerSocket s = new ServerSocket();
        try {
            s.bind(new InetSocketAddress(local, port), 32);
            return s;
        } catch (IOException e) {
            s.close();
            throw e;
        }
    }

    static String word(int bytes) {
        byte[] b = new byte[bytes];
        LUCK.nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format(Locale.ROOT, "%02x", x));
        return s.toString();
    }

    /** The first of the ways that answers, with what is in it. */
    static Source find(List<String> ways, boolean live, Map<String, String> headers, Set<String> trusted) throws IOException {
        IOException last = new IOException("line");
        for (String way : ways) {
            Map<String, String> ask = new HashMap<>(headers);
            if (!live) ask.put("Range", "bytes=0-1023");
            HttpURLConnection line = null;
            try {
                line = Net.open(way, trusted, ask, 15000);
                int status = line.getResponseCode();
                // The same film may have been open a moment ago, and a server of one line still counts that.
                for (int k = 1; !live && k < 5 && Net.busy(status); k++) {
                    line.disconnect();
                    android.os.SystemClock.sleep(500L * k);
                    line = Net.open(way, trusted, ask, 15000);
                    status = line.getResponseCode();
                }
                if (status != 200 && status != 206) {
                    last = new IOException(status == 404 || status == 410 ? "gone" : status == 401 || status == 403 || status == 429 || status == 456 || status == 458 ? "refused" : "server");
                    continue;
                }
                byte[] head = new byte[600];
                int n = 0;
                InputStream in = line.getInputStream();
                for (int k; n < head.length && (k = in.read(head, n, head.length - n)) > 0; ) n += k;
                if (n == 0) {
                    last = new IOException("server");
                    continue;
                }
                return new Source(way, kind(head, n, String.valueOf(line.getContentType()), line.getURL().getPath()), live, headers, trusted);
            } catch (IOException e) {
                last = e;
            } finally {
                if (line != null) line.disconnect();
            }
        }
        throw last;
    }

    /** What the film is packed in, by its first bytes. What a server says of it is often wrong. */
    static String kind(byte[] b, int n, String said, String path) {
        String text = new String(b, 0, Math.min(n, 64), StandardCharsets.ISO_8859_1);
        if (text.replaceFirst("^[^#]{0,4}", "").startsWith("#EXTM3U")) return HLS;
        if (n > 8 && text.startsWith("ftyp", 4)) return "video/mp4";
        if (n > 4 && (b[0] & 0xff) == 0x1a && (b[1] & 0xff) == 0x45 && (b[2] & 0xff) == 0xdf) return new String(b, 0, n, StandardCharsets.ISO_8859_1).contains("webm") ? "video/webm" : "video/x-matroska";
        if (n > 188 && b[0] == 0x47 && b[188] == 0x47) return "video/mp2t";
        if (text.startsWith("RIFF")) return "video/x-msvideo";
        String type = said.split(";")[0].trim().toLowerCase(Locale.ROOT), p = String.valueOf(path).toLowerCase(Locale.ROOT);
        if (p.endsWith(".mkv")) return "video/x-matroska";
        if (p.endsWith(".ts")) return "video/mp2t";
        return type.startsWith("video/") ? type : "video/mp4";
    }

    /** Puts another film in the place of the one before. The address of the old one opens nothing any more. */
    String film(Source next) {
        synchronized (tickets) {
            tickets.clear();
            known.clear();
        }
        source = next;
        return ticket(next.address, next.list() ? ".m3u8" : end(next.mime));
    }

    private static String end(String mime) {
        return mime.contains("matroska") ? ".mkv" : mime.contains("mp2t") ? ".ts" : mime.contains("msvideo") ? ".avi" : mime.contains("webm") ? ".webm" : ".mp4";
    }

    private String ticket(String address, String end) {
        synchronized (tickets) {
            String had = known.get(address);
            if (had != null) return front + prefix + had;
            if (tickets.size() >= MOST) {
                // The first one is the film itself and stays.
                var all = tickets.entrySet().iterator();
                all.next();
                known.remove(all.next().getValue());
                all.remove();
            }
            String made = word(12) + end;
            tickets.put(made, address);
            known.put(address, made);
            return front + prefix + made;
        }
    }

    /** Every address in a list of parts becomes one of this phone. */
    private String rewrite(String raw, URL from) throws IOException {
        StringBuilder out = new StringBuilder();
        for (String line : raw.split("\r?\n")) {
            String s = line.trim();
            if (s.startsWith("#")) {
                Matcher m = INSIDE.matcher(s);
                StringBuffer b = new StringBuffer();
                while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement("URI=\"" + part(m.group(1), from) + "\""));
                out.append(m.appendTail(b));
            } else if (!s.isEmpty()) out.append(part(s, from));
            out.append('\n');
        }
        return out.toString();
    }

    private String part(String to, URL from) throws IOException {
        if (to.startsWith("data:")) return to;
        URL u = Net.address(from, to);
        Matcher end = Pattern.compile("\\.[a-zA-Z0-9]{2,4}$").matcher(u.getPath());
        return ticket(u.toString(), end.find() ? end.group() : "");
    }

    /* ---- one question of the television ---- */

    private void hold(Socket s) {
        open.add(s);
        try (s) {
            if (shut) return;
            s.setSoTimeout(20000);
            s.setTcpNoDelay(true);
            Ask ask = read(new BufferedInputStream(s.getInputStream(), 8192));
            if (ask == null) return;
            ask.peer = s.getInetAddress().getHostAddress();
            OutputStream out = new BufferedOutputStream(s.getOutputStream(), 65536);
            if (!answer(ask, out)) say(out, 404, "text/plain", new byte[0], Map.of(), false);
            out.flush();
        } catch (IOException | RuntimeException gone) {
            // The television shut the line, or the film did. It asks again when it wants more.
        } finally {
            open.remove(s);
        }
    }

    private static Ask read(InputStream in) throws IOException {
        ByteArrayOutputStream head = new ByteArrayOutputStream();
        for (int c, last = 0; (c = in.read()) >= 0; last = c == '\r' ? last : c) {
            if (c == '\n' && last == '\n') break;
            if (c != '\r') head.write(c);
            if (head.size() > 16000) return null;
        }
        String[] lines = head.toString("ISO-8859-1").split("\n");
        String[] first = lines[0].split(" ");
        if (first.length < 2) return null;
        Ask a = new Ask();
        a.method = first[0];
        a.path = first[1].replaceFirst("^http://[^/]+", "");
        int size = 0;
        for (String line : lines) {
            int at = line.indexOf(':');
            if (at < 1) continue;
            String key = line.substring(0, at).trim().toLowerCase(Locale.ROOT), value = line.substring(at + 1).trim();
            if ("host".equals(key)) a.host = value;
            if ("origin".equals(key)) a.origin = value;
            if ("range".equals(key) && value.matches("bytes=\\d*-\\d*")) a.range = value;
            if ("getcontentfeatures.dlna.org".equals(key) || "transfermode.dlna.org".equals(key)) a.dlna = true;
            if ("content-length".equals(key) && value.matches("\\d{1,4}")) size = Integer.parseInt(value);
        }
        if (size > 0) {
            byte[] b = new byte[size];
            int n = 0;
            for (int k; n < size && (k = in.read(b, n, size - n)) > 0; ) n += k;
            a.body = b;
        }
        return a;
    }

    static void say(OutputStream out, int status, String type, byte[] body, Map<String, String> more, boolean head) throws IOException {
        Map<String, String> all = new LinkedHashMap<>(more);
        all.put("Content-Type", type);
        all.put("Content-Length", String.valueOf(body.length));
        all.put("Cache-Control", "no-store");
        head(out, status, all);
        if (!head) out.write(body);
    }

    static void head(OutputStream out, int status, Map<String, String> headers) throws IOException {
        StringBuilder s = new StringBuilder("HTTP/1.1 ").append(status).append(status == 206 ? " Partial Content" : status < 300 ? " OK" : status < 400 ? " See Other" : " Refused").append("\r\n");
        for (Map.Entry<String, String> h : headers.entrySet()) s.append(h.getKey()).append(": ").append(h.getValue().replaceAll("[\r\n]", " ")).append("\r\n");
        out.write(s.append("Connection: close\r\n\r\n").toString().getBytes(StandardCharsets.UTF_8));
    }

    private boolean answer(Ask ask, OutputStream out) throws IOException {
        if (page != null && page.serve(ask, out)) return true;
        if (guest.isEmpty() || !guest.equals(ask.peer) || !ask.path.startsWith(prefix)) return false;
        String to;
        synchronized (tickets) {
            to = tickets.get(ask.path.substring(prefix.length()));
        }
        Source s = source;
        if (to == null || s == null) return false;
        asked = System.currentTimeMillis();
        boolean head = "HEAD".equals(ask.method), itself = to.equals(s.address);
        Map<String, String> back = new LinkedHashMap<>();
        back.put("Access-Control-Allow-Origin", "*");
        back.put("Access-Control-Allow-Headers", "Range,Content-Type");
        back.put("Access-Control-Expose-Headers", "Content-Length,Content-Range,Accept-Ranges");
        if ("OPTIONS".equals(ask.method)) {
            head(out, 204, back);
            return true;
        }
        if (!head && !"GET".equals(ask.method)) return false;
        if (ask.dlna) {
            back.put("transferMode.dlna.org", "Streaming");
            back.put("contentFeatures.dlna.org", s.live ? "DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000" : "DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000");
        }
        // A channel is not opened only to tell its type: many subscriptions allow one line at a time.
        if (head && itself && s.live) {
            back.put("Content-Type", s.mime);
            head(out, 200, back);
            return true;
        }
        Map<String, String> with = new HashMap<>(s.headers);
        with.put("Accept-Encoding", "identity");
        if (!ask.range.isEmpty()) with.put("Range", ask.range);
        HttpURLConnection line = Net.open(to, s.trusted, with, 25000);
        // A server that allows one line may still count the one before when the film is moved.
        for (int k = 1; itself && !s.live && !head && !shut && k < 6 && Net.busy(line.getResponseCode()); k++) {
            line.disconnect();
            android.os.SystemClock.sleep(500L * k);
            line = Net.open(to, s.trusted, with, 25000);
        }
        try {
            int status = line.getResponseCode();
            if (itself) android.util.Log.i("relay", ask.method + " " + ask.range + " " + status);
            if (status >= 400) {
                head(out, status, back);
                return true;
            }
            String type = String.valueOf(line.getContentType());
            if (itself ? s.list() : type.toLowerCase(Locale.ROOT).contains("mpegurl") || line.getURL().getPath().toLowerCase(Locale.ROOT).endsWith(".m3u8")) {
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                pour(line.getInputStream(), all, 4 << 20);
                String raw = all.toString("UTF-8");
                if (!raw.contains("#EXTM3U")) throw new IOException("list");
                say(out, 200, HLS, rewrite(raw, line.getURL()).getBytes(StandardCharsets.UTF_8), back, head);
                return true;
            }
            back.put("Content-Type", itself ? s.mime : "null".equals(type) ? "video/mp2t" : type);
            for (String k : new String[]{"Content-Length", "Content-Range", "Accept-Ranges"}) if (line.getHeaderField(k) != null) back.put(k, line.getHeaderField(k));
            head(out, status, back);
            if (head) return true;
            out.flush();
            pour(line.getInputStream(), out, Long.MAX_VALUE);
            return true;
        } finally {
            line.disconnect();
        }
    }

    private void pour(InputStream in, OutputStream out, long most) throws IOException {
        byte[] b = new byte[65536];
        long sum = 0;
        for (int n; !shut && (n = in.read(b)) > 0; ) {
            if ((sum += n) > most) throw new IOException("too big");
            out.write(b, 0, n);
            asked = System.currentTimeMillis();
        }
        out.flush();
    }

    void close() {
        shut = true;
        try {
            door.close();
        } catch (IOException ignored) {
            // It is shut either way.
        }
        for (Socket s : open) try {
            s.close();
        } catch (IOException ignored) {
            // Gone already.
        }
        hands.shutdownNow();
    }

    /** Whether two devices are in the same home. */
    static boolean near(InetAddress a, InetAddress b, int bits) {
        if (!(a instanceof Inet4Address) || !(b instanceof Inet4Address)) return false;
        int mask = bits == 0 ? 0 : -1 << (32 - bits);
        return (number(a) & mask) == (number(b) & mask);
    }

    private static int number(InetAddress a) {
        int n = 0;
        for (byte b : a.getAddress()) n = n << 8 | b & 0xff;
        return n;
    }
}
