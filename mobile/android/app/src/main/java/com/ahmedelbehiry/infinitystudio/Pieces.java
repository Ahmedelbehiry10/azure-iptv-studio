package com.ahmedelbehiry.infinitystudio;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A film that its server gives as a list of small pieces. Every piece is brought into one folder, and a list is written there that names only what lies beside it,
 * so the phone plays the film without the internet. A piece that is there is not asked for again.
 */
final class Pieces {
    static final String LIST = "index.m3u8";
    private static final int MOST = 8_000_000, LANES = 6;
    private static final Pattern PAIR = Pattern.compile("([A-Z0-9-]+)=(\"[^\"]*\"|[^\",]*)");

    interface Way {
        HttpURLConnection open(String address, Map<String, String> more) throws IOException;
    }

    interface Watch {
        boolean goes();

        /** How much came so far, and about how much it will be: nothing while that is not known. */
        void at(long got, long size);

        long room();
    }

    private static final class Part {
        String address, name;
        /** What stands before it in the list. */
        final List<String> before = new ArrayList<>();
        long from = -1, count = -1;
        double seconds;
    }

    private static final class Track {
        String name;
        URL at;
        final List<Part> parts = new ArrayList<>(), extras = new ArrayList<>();
        final Map<String, Part> known = new LinkedHashMap<>();
        long first;
        double target = 6;
        boolean ended, optional;
    }

    private final Way way;
    private final Watch watch;
    private final File home;
    /** The tallest picture that is wanted, and the exact rate of the one that was chosen. */
    private final int tall;
    private final long rate;
    private String chosen = "";
    private long got, size, told;
    private double done, whole;

    Pieces(File home, int tall, long rate, Way way, Watch watch) {
        this.home = home;
        this.tall = tall > 0 ? tall : 1080;
        this.rate = rate;
        this.way = way;
        this.watch = watch;
    }

    static boolean list(byte[] start, int n) {
        return new String(start, 0, Math.min(n, 24), StandardCharsets.UTF_8).replaceFirst("^[^#]{0,4}", "").startsWith("#EXTM3U");
    }

    static byte[] read(InputStream in, byte[] had, int n, int most) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(had, 0, n);
        byte[] b = new byte[16384];
        for (int k; (k = in.read(b)) > 0; ) {
            out.write(b, 0, k);
            if (out.size() > most) throw new IOException("format");
        }
        return out.toByteArray();
    }

    static void wipe(File what) {
        File[] in = what.listFiles();
        if (in != null) for (File f : in) wipe(f);
        if (what.exists() && !what.delete()) what.deleteOnExit();
    }

    /* ---- what lies in the folder, for another app ---- */

    interface Step {
        boolean at(long bytes);
    }

    private static String words(File home, String name) throws IOException {
        return new String(Files.readAllBytes(new File(home, name).toPath()), StandardCharsets.UTF_8);
    }

    /** The name of the voice that lies beside the picture, or nothing when the picture has its own. */
    static String voice(File home) throws IOException {
        String best = "";
        for (String l : words(home, LIST).split("\n")) {
            if (!l.startsWith("#EXT-X-MEDIA:")) continue;
            Map<String, String> a = pairs(l);
            if (!"AUDIO".equals(a.get("TYPE"))) continue;
            if (a.get("URI") == null) return "";
            if (best.isEmpty() || "YES".equals(a.get("DEFAULT"))) best = bare(a.get("URI")).replace(".m3u8", "");
        }
        return best;
    }

    /** Whether the pieces are of the kind of MP4, with one beginning for all of them. */
    static boolean boxed(File home) throws IOException {
        return words(home, "v.m3u8").contains("#EXT-X-MAP:");
    }

    /** How much the picture and its voice weigh. */
    static long weight(File home) throws IOException {
        long all = 0;
        String voice = voice(home);
        for (String name : voice.isEmpty() ? new String[]{"v"} : new String[]{"v", voice}) for (String l : words(home, name + ".m3u8").split("\n")) if (!l.isEmpty() && !l.startsWith("#")) all += new File(home, l).length();
        return all;
    }

    /** Writes the pieces one after the other, opened with the key that lies beside them. False when it was stopped. */
    static boolean join(File home, String name, java.io.OutputStream out, Step watch) throws IOException {
        long sequence = 0, done = 0;
        byte[] key = null, iv = null;
        String map = "";
        byte[] b = new byte[131072];
        for (String l : words(home, name + ".m3u8").split("\n")) {
            if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) sequence = number(l.substring(22));
            else if (l.startsWith("#EXT-X-KEY:")) {
                Map<String, String> a = pairs(l);
                key = "AES-128".equals(a.get("METHOD")) ? Files.readAllBytes(new File(home, bare(a.get("URI"))).toPath()) : null;
                iv = a.get("IV") == null ? null : new java.math.BigInteger(a.get("IV").substring(2), 16).toByteArray();
            } else if (l.startsWith("#EXT-X-MAP:")) {
                String now = bare(pairs(l).get("URI"));
                // Another beginning in the middle is another film to most players.
                if (!map.isEmpty() && !now.equals(map)) throw new IOException("kind");
                if (map.isEmpty()) out.write(Files.readAllBytes(new File(home, now).toPath()));
                map = now;
            } else if (!l.isEmpty() && !l.startsWith("#")) {
                InputStream in = new java.io.FileInputStream(new File(home, l));
                if (key != null) in = opened(in, key, iv != null ? iv : java.math.BigInteger.valueOf(sequence).toByteArray());
                try (InputStream from = in) {
                    for (int n; (n = from.read(b)) > 0; ) {
                        out.write(b, 0, n);
                        done += n;
                        if (!watch.at(done)) return false;
                    }
                }
                sequence++;
            }
        }
        return true;
    }

    private static InputStream opened(InputStream in, byte[] key, byte[] number) throws IOException {
        byte[] iv = new byte[16];
        for (int k = 0; k < Math.min(16, number.length); k++) iv[15 - k] = number[number.length - 1 - k];
        try {
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/CBC/PKCS5Padding");
            c.init(javax.crypto.Cipher.DECRYPT_MODE, new javax.crypto.spec.SecretKeySpec(key, "AES"), new javax.crypto.spec.IvParameterSpec(iv));
            return new javax.crypto.CipherInputStream(in, c);
        } catch (java.security.GeneralSecurityException | IllegalArgumentException odd) {
            in.close();
            throw new IOException("kind", odd);
        }
    }

    /** Brings all of it. False when the person stopped it. */
    boolean bring(URL at, String text) throws IOException {
        List<Track> tracks = new ArrayList<>();
        StringBuilder top = new StringBuilder("#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-INDEPENDENT-SEGMENTS\n");
        if (text.contains("#EXT-X-STREAM-INF")) choose(at, text, tracks, top);
        else {
            Track one = new Track();
            one.name = "v";
            one.at = at;
            parse(one, text);
            tracks.add(one);
            top.append("#EXT-X-STREAM-INF:BANDWIDTH=2000000\nv.m3u8\n");
        }
        if (tracks.get(0).parts.isEmpty()) throw new IOException("format");
        same(tracks);
        for (Track t : tracks) {
            whole += seconds(t);
            for (Part p : t.parts) if (file(p).exists()) {
                got += file(p).length();
                done += p.seconds;
            }
        }
        tell(true);
        for (Track t : tracks) try {
            if (!track(t)) return false;
        } catch (IOException e) {
            // Words that did not come do not take the film away.
            if (!t.optional || !watch.goes() || "full".equals(e.getMessage())) throw e;
            t.parts.removeIf(p -> !file(p).exists());
            t.ended = true;
        }
        for (Track t : tracks) write(t);
        put(new File(home, LIST), top.toString().getBytes(StandardCharsets.UTF_8));
        size = got;
        tell(true);
        return true;
    }

    /** Sound alone is no film. */
    private static boolean voice(Map<String, String> a) {
        return a.containsKey("CODECS") && !a.containsKey("RESOLUTION") && !a.get("CODECS").matches("(?i).*(avc|hvc|hev|dvh|vp0?9|av01).*");
    }

    /** The pictures that a list of lists offers: how tall each is, its rate as the list says it, and what it takes a second. The best comes first. */
    static List<long[]> offers(String text) {
        List<long[]> out = new ArrayList<>();
        for (String l : text.split("\\r?\\n")) {
            if (!l.startsWith("#EXT-X-STREAM-INF:")) continue;
            Map<String, String> a = pairs(l);
            if (voice(a)) continue;
            long rate = number(a.get("BANDWIDTH")), real = number(a.get("AVERAGE-BANDWIDTH"));
            out.add(new long[]{height(a), rate, real > 0 ? real : rate});
        }
        out.sort((a, b) -> a[0] != b[0] ? Long.compare(b[0], a[0]) : Long.compare(b[1], a[1]));
        return out;
    }

    /** The best picture that is wanted, with every voice and all the words that belong to it. */
    private void choose(URL at, String text, List<Track> tracks, StringBuilder top) throws IOException {
        String[] lines = text.split("\\r?\\n");
        Map<String, String> best = null;
        String where = "";
        for (int i = 0; i < lines.length; i++) {
            if (!lines[i].startsWith("#EXT-X-STREAM-INF:")) continue;
            int k = i + 1;
            while (k < lines.length && (lines[k].trim().isEmpty() || lines[k].startsWith("#"))) k++;
            if (k >= lines.length) break;
            Map<String, String> a = pairs(lines[i]);
            if (!voice(a) && (best == null || better(a, best))) {
                best = a;
                where = lines[k].trim();
            }
        }
        if (best == null) throw new IOException("format");
        chosen = height(best) + " " + number(best.get("BANDWIDTH")) + "\n";
        Track film = load(at, where, "v");
        tracks.add(film);
        StringBuilder line = new StringBuilder("#EXT-X-STREAM-INF:BANDWIDTH=" + Math.max(1, number(best.get("BANDWIDTH"))));
        for (String k : new String[]{"CODECS", "RESOLUTION", "FRAME-RATE"}) if (best.containsKey(k)) line.append(',').append(k).append('=').append(best.get(k));
        for (String kind : new String[]{"AUDIO", "SUBTITLES"}) {
            String group = best.get(kind);
            if (group == null) continue;
            int n = 0;
            for (String l : lines) {
                if (!l.startsWith("#EXT-X-MEDIA:")) continue;
                Map<String, String> a = pairs(l);
                if (!kind.equals(a.get("TYPE")) || !group.equals(a.get("GROUP-ID")) || n >= 12) continue;
                String own = a.get("URI");
                if (own != null) {
                    String name = ("AUDIO".equals(kind) ? "a" : "s") + n;
                    Track t;
                    try {
                        t = load(at, bare(own), name);
                    } catch (IOException e) {
                        if ("AUDIO".equals(kind) || !watch.goes()) throw e;
                        continue;
                    }
                    t.optional = "SUBTITLES".equals(kind);
                    tracks.add(t);
                    a.put("URI", '"' + name + ".m3u8\"");
                }
                StringBuilder m = new StringBuilder();
                for (Map.Entry<String, String> e : a.entrySet()) m.append(m.length() == 0 ? "" : ",").append(e.getKey()).append('=').append(e.getValue());
                top.append("#EXT-X-MEDIA:").append(m).append('\n');
                n++;
            }
            if (n > 0) line.append(',').append(kind).append('=').append(group);
        }
        top.append(line).append("\nv.m3u8\n");
    }

    private boolean better(Map<String, String> a, Map<String, String> b) {
        long x = height(a), y = height(b);
        if (rate > 0 && (number(a.get("BANDWIDTH")) == rate) != (number(b.get("BANDWIDTH")) == rate)) return number(a.get("BANDWIDTH")) == rate;
        // Larger than what is wanted only costs its room.
        if ((x > tall) != (y > tall)) return y > tall;
        if (x > tall && x != y) return x < y;
        return x != y && x > 0 && y > 0 ? x > y : number(a.get("BANDWIDTH")) > number(b.get("BANDWIDTH"));
    }

    private static long height(Map<String, String> a) {
        String[] r = a.getOrDefault("RESOLUTION", "").split("x");
        if (r.length != 2) return 0;
        // A wide film of 1920 by 800 is what everybody calls 1080.
        long wide = Math.max(number(r[0]), number(r[1])), low = Math.min(number(r[0]), number(r[1]));
        return Math.max(low, Math.round(wide * 9 / 16.0));
    }

    static Map<String, String> pairs(String line) {
        Map<String, String> out = new LinkedHashMap<>();
        Matcher m = PAIR.matcher(line.substring(line.indexOf(':') + 1));
        while (m.find()) out.put(m.group(1), m.group(2));
        return out;
    }

    private static String bare(String s) {
        return s.replace("\"", "").trim();
    }

    private static long number(String s) {
        try {
            return s == null ? 0 : (long) Double.parseDouble(s.trim());
        } catch (NumberFormatException none) {
            return 0;
        }
    }

    private static double seconds(Track t) {
        double all = 0;
        for (Part p : t.parts) all += p.seconds;
        return all;
    }

    private Track load(URL from, String address, String name) throws IOException {
        Track t = new Track();
        t.name = name;
        t.at = Net.address(from, address);
        read(t);
        return t;
    }

    private void read(Track t) throws IOException {
        HttpURLConnection line = open(t.at.toString(), new LinkedHashMap<>());
        try (InputStream in = line.getInputStream()) {
            t.at = line.getURL();
            parse(t, new String(read(in, new byte[0], 0, MOST), StandardCharsets.UTF_8));
        } finally {
            line.disconnect();
        }
    }

    /** Takes in what the list says. A list that is read again only gives what is new in it. */
    private void parse(Track t, String text) throws IOException {
        if (!list(text.getBytes(StandardCharsets.UTF_8), 24)) throw new IOException("server");
        List<String> before = new ArrayList<>();
        long sequence = 0, last = 0, from = -1, count = -1;
        double seconds = 0;
        boolean begun = !t.parts.isEmpty();
        long next = t.first + t.parts.size();
        for (String raw : text.split("\\r?\\n")) {
            String l = raw.trim();
            if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
                sequence = number(l.substring(22));
                if (!begun) t.first = sequence;
            } else if (l.startsWith("#EXT-X-TARGETDURATION:")) t.target = Math.max(1, number(l.substring(22)));
            else if (l.startsWith("#EXT-X-ENDLIST")) t.ended = true;
            else if (l.startsWith("#EXTINF:")) {
                String s = l.substring(8).split(",")[0].trim();
                try {
                    seconds = Math.max(0, Double.parseDouble(s));
                } catch (NumberFormatException odd) {
                    seconds = t.target;
                }
            } else if (l.startsWith("#EXT-X-BYTERANGE:")) {
                String[] r = l.substring(17).split("@");
                count = number(r[0]);
                from = r.length > 1 ? number(r[1]) : last;
            } else if (l.startsWith("#EXT-X-DISCONTINUITY") && !l.startsWith("#EXT-X-DISCONTINUITY-SEQUENCE")) before.add("#EXT-X-DISCONTINUITY");
            else if (l.startsWith("#EXT-X-KEY:") || l.startsWith("#EXT-X-MAP:")) {
                boolean key = l.startsWith("#EXT-X-KEY:");
                Map<String, String> a = pairs(l);
                String method = a.getOrDefault("METHOD", "NONE"), own = a.get("URI");
                if (key && "NONE".equals(method)) {
                    before.add("#EXT-X-KEY:METHOD=NONE");
                    continue;
                }
                // Only the plain lock of lists is opened by a key that the server gives. The others belong to a protected film.
                if (own == null || key && (!"AES-128".equals(method) || !"identity".equals(bare(a.getOrDefault("KEYFORMAT", "identity"))))) throw new IOException("format");
                Part x = new Part();
                x.address = Net.address(t.at, bare(own)).toString();
                if (a.containsKey("BYTERANGE")) {
                    String[] r = bare(a.get("BYTERANGE")).split("@");
                    x.count = number(r[0]);
                    x.from = r.length > 1 ? number(r[1]) : 0;
                }
                String id = l.charAt(7) + x.address + x.from;
                Part had = t.known.get(id);
                if (had == null) {
                    x.name = t.name + (key ? "k" : "m") + t.extras.size() + (key ? ".key" : ".mp4");
                    t.known.put(id, x);
                    t.extras.add(x);
                    had = x;
                }
                String iv = a.get("IV");
                before.add(key ? "#EXT-X-KEY:METHOD=AES-128,URI=\"" + had.name + "\"" + (iv == null ? "" : ",IV=" + iv.replaceAll("[^0-9a-fA-FxX]", "")) : "#EXT-X-MAP:URI=\"" + had.name + "\"");
            } else if (!l.isEmpty() && !l.startsWith("#")) {
                Part p = new Part();
                p.address = Net.address(t.at, l).toString();
                p.seconds = seconds;
                p.from = from;
                p.count = count;
                p.name = t.name + sequence + end(p.address);
                p.before.addAll(before);
                if (!begun || sequence >= next) t.parts.add(p);
                if (count >= 0) last = from + count;
                before.clear();
                from = count = -1;
                sequence++;
            }
            if (t.parts.size() > 60_000) throw new IOException("format");
        }
    }

    private static String end(String address) {
        Matcher m = Pattern.compile("\\.(ts|aac|ac3|ec3|mp3|mp4|m4s|m4a|m4v|cmfv|cmfa|vtt|webvtt)(?=$|[?#])").matcher(address.toLowerCase(Locale.ROOT));
        return m.find() ? "." + m.group(1) : ".ts";
    }

    private File file(Part p) {
        return new File(home, p.name);
    }

    /** Pieces of another copy of the film must not be mixed with these. */
    private void same(List<Track> tracks) throws IOException {
        StringBuilder s = new StringBuilder(chosen);
        for (Track t : tracks) s.append(t.name).append(' ').append(t.first).append(' ').append(t.ended ? t.parts.size() + " " + Math.round(seconds(t)) : "grows").append('\n');
        byte[] now = s.toString().getBytes(StandardCharsets.UTF_8);
        File plan = new File(home, "plan");
        if (home.isDirectory() && !(plan.exists() && java.util.Arrays.equals(Files.readAllBytes(plan.toPath()), now))) wipe(home);
        if (!home.isDirectory() && !home.mkdirs()) throw new IOException("full");
        put(plan, now);
    }

    private boolean track(Track t) throws IOException {
        int still = 0;
        for (int i = 0, x = 0; ; ) {
            for (; x < t.extras.size(); x++) if (!piece(t.extras.get(x))) return false;
            many(t.parts.subList(i, t.parts.size()));
            for (; i < t.parts.size(); i++) if (!piece(t.parts.get(i))) return false;
            if (t.ended) return true;
            // A film without an end in its list is still being made by the server. When nothing more comes, that was all of it.
            int had = t.parts.size();
            for (int s = 0; s < t.target * 2; s++) {
                if (!watch.goes()) return false;
                rest(500);
            }
            double was = seconds(t);
            read(t);
            whole += seconds(t) - was;
            still = t.parts.size() == had ? still + 1 : 0;
            if (still >= 4) t.ended = true;
        }
    }

    private static void rest(long time) throws IOException {
        try {
            Thread.sleep(time);
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
            throw new IOException("line");
        }
    }

    /** Several pieces at once, as every player asks for them. What did not come is left to be asked for one by one, and a server that bears less gets less. */
    private void many(List<Part> parts) throws IOException {
        List<Part> left = new ArrayList<>();
        for (int lanes = LANES; lanes > 1; ) {
            left.clear();
            for (Part p : parts) if (!file(p).exists()) left.add(p);
            if (left.size() < 4 || !watch.goes()) return;
            java.util.concurrent.atomic.AtomicInteger next = new java.util.concurrent.atomic.AtomicInteger(), came = new java.util.concurrent.atomic.AtomicInteger();
            java.util.concurrent.atomic.AtomicBoolean stop = new java.util.concurrent.atomic.AtomicBoolean();
            List<Thread> all = new ArrayList<>();
            for (int k = 0; k < Math.min(lanes, left.size()); k++) {
                Thread one = new Thread(() -> {
                    for (int n; !stop.get() && (n = next.getAndIncrement()) < left.size(); ) try {
                        if (!one(left.get(n))) stop.set(true);
                        else came.incrementAndGet();
                    } catch (IOException | RuntimeException refused) {
                        stop.set(true);
                    }
                }, "saves-piece");
                all.add(one);
                one.start();
            }
            try {
                for (Thread one : all) one.join();
            } catch (InterruptedException stopped) {
                stop.set(true);
                Thread.currentThread().interrupt();
                throw new IOException("line");
            }
            if (stop.get()) {
                if (came.get() < lanes * 4) lanes /= 2;
                if (watch.goes()) rest(500);
            }
        }
    }

    private boolean piece(Part p) throws IOException {
        if (file(p).exists()) return watch.goes();
        for (int k = 0; ; k++) try {
            return one(p);
        } catch (IOException e) {
            if (!watch.goes()) return false;
            if (k >= 3 || "full".equals(e.getMessage())) throw e;
            rest(700L * (k + 1));
        }
    }

    private boolean one(Part p) throws IOException {
        if (watch.room() < 200_000_000L) throw new IOException("full");
        Map<String, String> more = new LinkedHashMap<>();
        if (p.count >= 0) more.put("Range", "bytes=" + p.from + "-" + (p.from + p.count - 1));
        HttpURLConnection line = open(p.address, more);
        File next = new File(home, p.name + ".new");
        long came = 0;
        boolean all = false;
        try (InputStream in = line.getInputStream(); FileOutputStream out = new FileOutputStream(next)) {
            boolean cut = p.count >= 0 && line.getResponseCode() == 200;
            long skip = cut ? p.from : 0, want = p.count >= 0 ? p.count : line.getContentLengthLong();
            byte[] b = new byte[65536];
            for (int n; (p.count < 0 || came < p.count) && (n = in.read(b)) > 0; ) {
                if (!watch.goes()) return false;
                int at = (int) Math.min(skip, n);
                skip -= at;
                int take = (int) (p.count >= 0 ? Math.min(n - at, p.count - came) : n - at);
                out.write(b, at, take);
                came += take;
                count(take, 0);
            }
            if (want >= 0 && came < want) throw new IOException("line");
            if (came == 0) throw new IOException("server");
            all = true;
        } catch (IOException e) {
            count(-came, 0);
            if (watch.room() < 1_000_000L) throw new IOException("full");
            throw e;
        } finally {
            // A line that gave all of its piece is used again for the next one.
            if (!all) line.disconnect();
        }
        Files.move(next.toPath(), file(p).toPath(), StandardCopyOption.REPLACE_EXISTING);
        count(0, p.seconds);
        return true;
    }

    private synchronized void count(long bytes, double seconds) {
        got += bytes;
        done += seconds;
        tell(false);
    }

    /** The addresses of pieces live for a short while. One that is refused is asked for again through a new list. */
    private HttpURLConnection open(String address, Map<String, String> more) throws IOException {
        HttpURLConnection line = way.open(address, more);
        int status = line.getResponseCode();
        if (status == 200 || status == 206) return line;
        line.disconnect();
        throw new IOException("server");
    }

    private void write(Track t) throws IOException {
        double longest = t.target;
        for (Part p : t.parts) longest = Math.max(longest, p.seconds);
        StringBuilder s = new StringBuilder("#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-TARGETDURATION:" + (long) Math.ceil(longest) + "\n#EXT-X-MEDIA-SEQUENCE:" + t.first + "\n");
        for (Part p : t.parts) {
            for (String b : p.before) s.append(b).append('\n');
            s.append(String.format(Locale.ROOT, "#EXTINF:%.5f,\n", p.seconds)).append(p.name).append('\n');
        }
        put(new File(home, t.name + ".m3u8"), s.append("#EXT-X-ENDLIST\n").toString().getBytes(StandardCharsets.UTF_8));
    }

    private void put(File to, byte[] what) throws IOException {
        File next = new File(home, "write");
        try (FileOutputStream out = new FileOutputStream(next)) {
            out.write(what);
            out.getFD().sync();
        }
        Files.move(next.toPath(), to.toPath(), StandardCopyOption.REPLACE_EXISTING);
    }

    private synchronized void tell(boolean surely) {
        long t = System.currentTimeMillis();
        if (!surely && t - told < 900) return;
        told = t;
        // The first pieces say too little about the rest.
        if (size != got || got == 0) size = done >= 20 && whole > 0 ? Math.max(got, Math.round(got * (whole / Math.min(done, whole)))) : 0;
        watch.at(got, size);
    }
}
