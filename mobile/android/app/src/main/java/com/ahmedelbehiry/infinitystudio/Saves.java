package com.ahmedelbehiry.infinitystudio;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * The films and the episodes that are kept on the phone. One comes down at a time: many subscriptions allow one line.
 * The films lie in the folder of the app, and the list of them beside, locked, because an address may hold the name and the word of the subscription.
 */
final class Saves {
    static final String WAIT = "wait", RUN = "run", REST = "rest", DONE = "done", LOST = "lost";
    private static Saves only;
    private final Context app;
    private final Accounts accounts;
    private final File home, book;
    private final List<JSONObject> all = new ArrayList<>();
    private Consumer<String> ear;
    private Thread worker;
    private volatile String now = "";
    /** The films that go into the Downloads folder one after the other. */
    private final java.util.concurrent.ExecutorService hands = java.util.concurrent.Executors.newSingleThreadExecutor();
    /** The lines that are open for the film that comes down now, the last ones of many. */
    private final java.util.ArrayDeque<HttpURLConnection> open = new java.util.ArrayDeque<>();
    /** How many lines a server bore, until the app is shut. */
    private final Map<String, Integer> bore = new HashMap<>();
    /** Whether a film of a subscription is being watched on this phone: it needs one of the lines. */
    static volatile boolean watched;
    private long told;

    static synchronized Saves of(Context any) {
        if (only == null) only = new Saves(any.getApplicationContext());
        return only;
    }

    private Saves(Context app) {
        this.app = app;
        accounts = new Accounts(app);
        File out = app.getExternalFilesDir("Films");
        home = out != null ? out : new File(app.getFilesDir(), "Films");
        book = new File(app.getFilesDir(), "saves");
        try {
            JSONArray list = new JSONArray(Accounts.unlock(new String(Files.readAllBytes(book.toPath()), StandardCharsets.US_ASCII)));
            for (int i = 0; i < list.length(); i++) {
                JSONObject s = list.getJSONObject(i);
                if (RUN.equals(s.getString("state")) || WAIT.equals(s.getString("state"))) s.put("state", REST);
                s.remove("moving");
                // The person may have taken it out of the Downloads folder since then.
                if (s.has("out") && !Carry.there(app, s.getString("out"))) s.remove("out");
                if (DONE.equals(s.getString("state")) && !s.has("out") && !there(s).exists()) s.put("state", LOST).put("why", "gone");
                all.add(s);
            }
        } catch (IOException | java.security.GeneralSecurityException | JSONException | RuntimeException none) {
            // Nothing was kept yet.
        }
    }

    synchronized void hear(Consumer<String> ear) {
        this.ear = ear;
    }

    private File file(JSONObject s) {
        return new File(home, s.optString("id").replaceAll("[^a-z0-9]", "") + ".film");
    }

    /** A film that came in pieces has a folder of its own. */
    private File folder(JSONObject s) {
        return new File(home, s.optString("id").replaceAll("[^a-z0-9]", "") + ".parts");
    }

    /** What the player opens. */
    private File there(JSONObject s) {
        File list = new File(folder(s), Pieces.LIST);
        return list.exists() ? list : file(s);
    }

    private JSONObject find(String id) {
        for (JSONObject s : all) if (s.optString("id").equals(id)) return s;
        return null;
    }

    /** What the page may see: no address. */
    synchronized JSONArray shown() throws JSONException {
        JSONArray out = new JSONArray();
        for (JSONObject s : all) out.put(new JSONObject().put("id", s.getString("id")).put("state", s.getString("state")).put("why", s.optString("why")).put("got", s.optLong("got")).put("size", s.optLong("size")).put("speed", s.optLong("speed")).put("at", s.optLong("at")).put("title", s.optString("title")).put("row", s.optJSONObject("row")).put("moving", s.optInt("moving", -1)).put("out", s.has("out")).put("stuck", s.optString("stuck")));
        return out;
    }

    synchronized boolean busy() {
        for (JSONObject s : all) if (RUN.equals(s.optString("state")) || WAIT.equals(s.optString("state")) || s.has("moving")) return true;
        return false;
    }

    private boolean asked() {
        for (JSONObject s : all) if (WAIT.equals(s.optString("state"))) return true;
        return false;
    }

    /** The film that goes into the Downloads folder now, while none comes down. */
    synchronized boolean moves() {
        return find(now) == null && moving() != null;
    }

    private JSONObject moving() {
        JSONObject first = null;
        for (JSONObject s : all) if (s.has("moving") && (first == null || s.optInt("moving") > first.optInt("moving"))) first = s;
        return first;
    }

    synchronized String title() {
        JSONObject s = find(now);
        if (s == null && moving() != null) return moving().optString("title") + "  " + moving().optInt("moving") + "%";
        if (s == null) return "";
        long size = s.optLong("size");
        return s.optString("title") + (size > 0 ? "  " + Math.min(100, s.optLong("got") * 100 / size) + "%" : "");
    }

    synchronized int part() {
        JSONObject s = find(now);
        if (s == null && moving() != null) return moving().optInt("moving");
        return s == null || s.optLong("size") <= 0 ? -1 : (int) Math.min(100, s.optLong("got") * 100 / s.optLong("size"));
    }

    /** Sets a film in the line. One that is there already goes on. */
    synchronized void add(JSONObject ask) throws JSONException, IOException {
        String id = (ask.getString("account") + ask.getString("type") + ask.getString("i")).toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]", "");
        if (id.length() > 90) id = id.substring(0, 60) + Integer.toHexString(id.hashCode());
        JSONObject had = find(id), row = ask.optJSONObject("row");
        if (row != null && row.toString().length() > 6000) throw new IOException("address");
        if (had == null) {
            String title = ask.optString("title");
            had = new JSONObject().put("id", id).put("account", ask.getString("account")).put("type", ask.getString("type")).put("i", ask.getString("i")).put("e", ask.optString("e")).put("u", ask.optString("u")).put("ua", ask.optString("ua")).put("rf", ask.optString("rf"))
                    .put("title", title.substring(0, Math.min(160, title.length()))).put("row", row).put("at", System.currentTimeMillis()).put("state", WAIT);
            all.add(had);
        } else if (!DONE.equals(had.getString("state"))) had.put("state", WAIT).put("why", "").put("e", ask.optString("e")).put("row", row);
        if (!DONE.equals(had.getString("state"))) had.put("tall", ask.optInt("tall")).put("rate", ask.optLong("rate"));
        keep();
        go();
    }

    synchronized void act(String id, String what) throws JSONException {
        JSONObject s = find(id);
        if (s == null) return;
        if ("rest".equals(what) && !DONE.equals(s.getString("state"))) {
            s.put("state", REST).put("speed", 0);
            cut(id);
        } else if ("go".equals(what) && !DONE.equals(s.getString("state"))) s.put("state", WAIT).put("why", "");
        else if ("move".equals(what)) {
            if (!DONE.equals(s.getString("state")) || s.has("out") || s.has("moving")) return;
            s.put("moving", 0).put("stuck", "");
            hands.execute(() -> move(s));
        } else if ("remove".equals(what)) {
            all.remove(s);
            cut(id);
            if (s.has("out")) {
                String out = s.getString("out");
                new Thread(() -> Carry.drop(app, out)).start();
            }
            Pieces.wipe(file(s));
            File parts = folder(s);
            new Thread(() -> Pieces.wipe(parts)).start();
        }
        keep();
        go();
    }

    /** One file in the Downloads folder takes the place of the copy that only this app can see. The list keeps the film and plays it from there. */
    private void move(JSONObject s) {
        String why = "", at = "";
        long size = Math.max(1, s.optLong("size"));
        try {
            JSONObject row = s.optJSONObject("row");
            String end = s.optString("e").toLowerCase(java.util.Locale.ROOT);
            JSONObject ep = row == null ? null : row.optJSONObject("ep");
            String title = ep == null ? s.optString("title") : row.optString("t") + " S" + two(ep.optInt("s")) + "E" + two(ep.optInt("e"));
            at = Carry.out(app, file(s), folder(s), title, end, bytes -> {
                int part = (int) Math.min(99, bytes * 100 / size);
                boolean more;
                synchronized (this) {
                    if (!all.contains(s)) return false;
                    more = s.optInt("moving") != part;
                    try {
                        s.put("moving", part);
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                }
                if (more) tell(false);
                return true;
            }).toString();
        } catch (IOException | RuntimeException e) {
            String m = String.valueOf(e.getMessage());
            why = m.matches("full|kind|permission") ? m : home.getUsableSpace() < 1_000_000L ? "full" : "move";
        }
        synchronized (this) {
            s.remove("moving");
            try {
                if (!all.contains(s)) {
                    if (!at.isEmpty()) Carry.drop(app, at);
                    return;
                }
                if (at.isEmpty()) s.put("stuck", why);
                else s.put("out", at);
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            } finally {
                keep();
            }
        }
        // Only when the list says where the film is now does the first copy go.
        if (!at.isEmpty()) {
            Pieces.wipe(file(s));
            Pieces.wipe(folder(s));
        }
        tell(true);
    }

    private static String two(int n) {
        return n < 10 ? "0" + n : String.valueOf(n);
    }

    /** Everything stops until the person says otherwise: the notice was pressed, or the phone gives no more time. */
    synchronized void rest() {
        try {
            for (JSONObject s : all) if (RUN.equals(s.optString("state")) || WAIT.equals(s.optString("state"))) s.put("state", REST).put("speed", 0);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        cut(now);
        keep();
        tell(true);
    }

    /** The film as it lies on the phone, or nothing. */
    synchronized String place(String id) {
        JSONObject s = find(id);
        if (s != null && s.has("out")) return Carry.there(app, s.optString("out")) ? s.optString("out") : "";
        return s != null && DONE.equals(s.optString("state")) && there(s).exists() ? android.net.Uri.fromFile(there(s)).toString() : "";
    }

    private void cut(String id) {
        if (!id.equals(now)) return;
        List<HttpURLConnection> shut;
        synchronized (open) {
            shut = new ArrayList<>(open);
            open.clear();
        }
        new Thread(() -> {
            for (HttpURLConnection line : shut) line.disconnect();
        }).start();
    }

    private HttpURLConnection opened(HttpURLConnection line) {
        synchronized (open) {
            open.add(line);
            if (open.size() > 12) open.poll();
        }
        return line;
    }

    /** How many lines a film may have. A subscription of one line gets one, and what is watched meanwhile keeps its own. */
    static int lanes(int lines, boolean watched) {
        int n = lines <= 0 ? 3 : Math.min(4, lines);
        return Math.max(1, watched ? n - 1 : n);
    }

    private static List<long[]> gaps(JSONObject s) {
        List<long[]> out = new ArrayList<>();
        JSONArray l = s.optJSONArray("left");
        for (int i = 0; l != null && i + 1 < l.length(); i += 2) if (l.optLong(i + 1) > l.optLong(i)) out.add(new long[]{l.optLong(i), l.optLong(i + 1)});
        return out;
    }

    private void keep() {
        try {
            File next = new File(book.getPath() + ".new");
            try (FileOutputStream out = new FileOutputStream(next)) {
                out.write(Accounts.lock(new JSONArray(all).toString()).getBytes(StandardCharsets.US_ASCII));
                out.getFD().sync();
            }
            Files.move(next.toPath(), book.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException | java.security.GeneralSecurityException full) {
            // The films are still there, and the list is written again with the next change.
        }
    }

    private void tell(boolean surely) {
        long t = System.currentTimeMillis();
        Consumer<String> to;
        String text;
        synchronized (this) {
            if (!surely && t - told < 900) return;
            told = t;
            to = ear;
            try {
                text = shown().toString();
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
        }
        if (to != null) to.accept(text);
        SaveService.refresh(app, this);
    }

    synchronized void go() {
        if (worker == null && asked()) {
            worker = new Thread(this::run, "saves");
            worker.start();
        }
        new Thread(() -> tell(true)).start();
    }

    private void run() {
        for (; ; ) {
            JSONObject next = null;
            synchronized (this) {
                for (JSONObject s : all) if (WAIT.equals(s.optString("state")) && next == null) next = s;
                if (next == null) {
                    worker = null;
                    now = "";
                    break;
                }
                now = next.optString("id");
                state(next, RUN, "");
            }
            tell(true);
            String why = "line";
            long most = next.optLong("got");
            for (int k = 0; k < 6 && running(next); k++) {
                try {
                    why = fetch(next);
                } catch (IOException | RuntimeException e) {
                    String m = String.valueOf(e.getMessage());
                    why = m.matches("gone|refused|server|format|full|address") ? m : "line";
                }
                if (!why.equals("line") && !why.equals("server")) break;
                // A line that breaks now and then is no reason to give up while the film goes on.
                if (next.optLong("got") > most + 1_000_000) {
                    most = next.optLong("got");
                    k = 0;
                }
                try {
                    Thread.sleep(2500L * (k + 1));
                } catch (InterruptedException stopped) {
                    break;
                }
            }
            synchronized (this) {
                if (running(next)) state(next, why.isEmpty() ? DONE : LOST, why);
                try {
                    next.put("speed", 0);
                } catch (JSONException impossible) {
                    throw new IllegalStateException(impossible);
                }
                keep();
            }
            tell(true);
        }
        tell(true);
    }

    private synchronized boolean running(JSONObject s) {
        return all.contains(s) && RUN.equals(s.optString("state"));
    }

    private static void state(JSONObject s, String now, String why) {
        try {
            s.put("state", now).put("why", why);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private String pieces(JSONObject s, java.net.URL at, String text, Map<String, String> headers, java.util.Set<String> hosts) throws IOException {
        long[] since = {System.currentTimeMillis(), -1};
        boolean all = new Pieces(folder(s), s.optInt("tall"), s.optLong("rate"), (address, more) -> {
            Map<String, String> say = new HashMap<>(headers);
            say.putAll(more);
            return opened(Net.open(address, hosts, say, 30000));
        }, new Pieces.Watch() {
            @Override
            public boolean goes() {
                return running(s);
            }

            @Override
            public void at(long got, long size) {
                long t = System.currentTimeMillis();
                synchronized (Saves.this) {
                    try {
                        s.put("got", got).put("size", size);
                        if (since[1] >= 0 && t > since[0]) s.put("speed", Math.max(0, got - since[1]) * 1000 / (t - since[0]));
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                }
                since[0] = t;
                since[1] = got;
                tell(false);
            }

            @Override
            public long room() {
                return home.getUsableSpace();
            }
        }).bring(at, text);
        return all ? "" : "stopped";
    }

    /** What a film can be had in, before it is begun. Its server is asked once, and the line is shut at once. A film of one file offers only its size. */
    JSONObject offers(JSONObject ask) throws IOException, JSONException {
        Accounts fresh = new Accounts(app);
        Map<String, String> headers = new HashMap<>();
        HttpURLConnection line = Net.open(way(ask, fresh, headers), fresh.hosts(), headers, 12000);
        try (InputStream in = line.getInputStream()) {
            JSONArray list = new JSONArray();
            if (line.getResponseCode() != 200) throw new IOException("server");
            byte[] start = new byte[24];
            int ready = 0;
            for (int n; ready < 24 && (n = in.read(start, ready, 24 - ready)) > 0; ) ready += n;
            boolean cut = Pieces.list(start, ready);
            if (cut) for (long[] o : Pieces.offers(new String(Pieces.read(in, start, ready, 8_000_000), StandardCharsets.UTF_8))) list.put(new JSONObject().put("h", o[0]).put("rate", o[1]).put("real", o[2]));
            return new JSONObject().put("list", list).put("size", cut ? 0 : Math.max(0, line.getContentLengthLong()));
        } finally {
            line.disconnect();
        }
    }

    private static String way(JSONObject s, Accounts fresh, Map<String, String> headers) throws IOException {
        List<String> ways = new ArrayList<>();
        JSONObject account = fresh.find(s.optString("account"));
        if (account == null) throw new IOException("gone");
        try {
            if ("xtream".equals(account.getString("kind"))) ways.addAll(Accounts.film(account, s.getString("type"), s.getString("i"), s.optString("e")));
        } catch (JSONException broken) {
            throw new IOException("address");
        }
        if (!s.optString("u").isEmpty()) ways.add(Net.address(null, s.optString("u")).toString());
        if (ways.isEmpty()) throw new IOException("address");
        if (!s.optString("ua").isEmpty()) headers.put("User-Agent", s.optString("ua").replaceAll("[^\\x20-\\x7e]", ""));
        if (!s.optString("rf").isEmpty()) headers.put("Referer", s.optString("rf").replaceAll("[^\\x21-\\x7e]", ""));
        headers.put("Accept-Encoding", "identity");
        return ways.get(0);
    }

    /** The film there is not the one that was begun: it comes from its beginning. */
    private IOException anew(JSONObject s, File to) {
        synchronized (this) {
            s.remove("left");
        }
        return new IOException(to.delete() ? "server" : "full");
    }

    /** The least that is worth a line of its own. */
    private static final long STEP = 8_000_000;

    /** Brings a film of one file over as many lines as the subscription and its server bear. */
    private String over(JSONObject s, File to, long size, List<long[]> left, HttpURLConnection line, InputStream in, int lines, String way, Map<String, String> headers, java.util.Set<String> hosts) throws IOException {
        String id = s.optString("account");
        int most;
        synchronized (this) {
            most = Math.min(lanes(lines, false), bore.getOrDefault(id, 9));
        }
        long[] since = {System.currentTimeMillis(), -1};
        Lanes all = new Lanes(to, size, STEP, most, (from, end) -> {
            Map<String, String> say = new HashMap<>(headers);
            say.put("Range", "bytes=" + from + "-" + (end - 1));
            return opened(Net.open(way, hosts, say, 30000));
        }, new Lanes.Watch() {
            @Override
            public boolean goes() {
                return running(s);
            }

            @Override
            public int most() {
                return lanes(lines, watched);
            }

            @Override
            public void at(long got) {
                long t = System.currentTimeMillis();
                if (since[1] >= 0 && t - since[0] < 1000) return;
                synchronized (Saves.this) {
                    try {
                        s.put("got", got);
                        if (since[1] >= 0) s.put("speed", Math.max(0, got - since[1]) * 1000 / (t - since[0]));
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                }
                since[0] = t;
                since[1] = got;
                tell(false);
            }

            @Override
            public void keep(List<long[]> gaps) {
                JSONArray l = new JSONArray();
                long missing = 0;
                for (long[] g : gaps) {
                    l.put(g[0]).put(g[1]);
                    missing += g[1] - g[0];
                }
                synchronized (Saves.this) {
                    try {
                        s.put("got", size - missing);
                        if (l.length() > 0) s.put("left", l);
                        else s.remove("left");
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                    if (Saves.this.all.contains(s)) Saves.this.keep();
                }
            }
        });
        try {
            return all.bring(left, line, in) ? "" : "stopped";
        } finally {
            synchronized (this) {
                if (all.bore() < most) bore.put(id, all.bore());
            }
        }
    }

    /** Brings the rest of a film. What is there already is not asked for again. */
    private String fetch(JSONObject s) throws IOException {
        Map<String, String> headers = new HashMap<>();
        // The subscription may have been changed since the app was opened.
        Accounts fresh = new Accounts(app);
        String way = way(s, fresh, headers);
        File to = file(s);
        if (!home.isDirectory() && !home.mkdirs()) throw new IOException("full");
        List<long[]> left;
        synchronized (this) {
            left = to.exists() && s.optLong("size") > 0 ? gaps(s) : new ArrayList<>();
            if (left.isEmpty()) s.remove("left");
        }
        long had = left.isEmpty() ? to.length() : left.get(0)[0];
        if (had > 0) headers.put("Range", "bytes=" + had + "-");
        HttpURLConnection line = opened(Net.open(way, fresh.hosts(), headers, 30000));
        try {
            int status = line.getResponseCode();
            if (status == 416 && left.isEmpty() && had > 0 && had == s.optLong("size")) return "";
            if (status == 416) {
                throw anew(s, to);
            }
            if (status == 404 || status == 410) throw new IOException("gone");
            if (status == 401 || status == 403 || status == 429 || status == 456 || status == 458) throw new IOException("refused");
            if (status != 200 && status != 206) throw new IOException("server");
            if (status == 200) had = 0;
            long rest = line.getContentLengthLong(), size = rest > 0 ? had + rest : 0;
            if (status == 206 && !left.isEmpty() && size != s.optLong("size")) throw anew(s, to);
            if (rest > 0 && home.getUsableSpace() < rest + 200_000_000L) throw new IOException("full");
            if (status == 200) left = new ArrayList<>();
            synchronized (this) {
                s.put("size", size);
                if (left.isEmpty()) {
                    s.put("got", had);
                    s.remove("left");
                }
            }
            byte[] part = new byte[131072];
            // Some servers give a list of pieces, whatever ending was asked for.
            InputStream first = line.getInputStream();
            int ready = 0;
            if (had == 0) {
                for (int n; ready < 24 && (n = first.read(part, ready, 24 - ready)) > 0; ) ready += n;
                if (Pieces.list(part, ready)) {
                    String text = new String(Pieces.read(first, part, ready, 8_000_000), StandardCharsets.UTF_8);
                    java.net.URL at = line.getURL();
                    line.disconnect();
                    headers.remove("Range");
                    Pieces.wipe(to);
                    return pieces(s, at, text, headers, fresh.hosts());
                }
            }
            JSONObject account = fresh.find(s.optString("account"));
            int lines = account == null ? 1 : account.optInt("lines");
            if (!left.isEmpty() || size - had > 3 * STEP && lanes(lines, false) > 1) {
                if (left.isEmpty()) {
                    try (RandomAccessFile out = new RandomAccessFile(to, "rw")) {
                        out.setLength(had);
                        out.seek(had);
                        out.write(part, 0, ready);
                    }
                    left.add(new long[]{had + ready, size});
                }
                return over(s, to, size, left, line, first, lines, way, headers, fresh.hosts());
            }
            long got = had, since = System.currentTimeMillis(), before = got;
            try (InputStream in = first; RandomAccessFile out = new RandomAccessFile(to, "rw")) {
                out.setLength(had);
                out.seek(had);
                out.write(part, 0, ready);
                got += ready;
                for (int n; (n = in.read(part)) > 0; ) {
                    if (!running(s)) return "stopped";
                    out.write(part, 0, n);
                    got += n;
                    long t = System.currentTimeMillis();
                    if (t - since >= 1000) {
                        synchronized (this) {
                            s.put("got", got).put("speed", (got - before) * 1000 / (t - since));
                        }
                        since = t;
                        before = got;
                        tell(false);
                    }
                }
            } catch (IOException e) {
                if (home.getUsableSpace() < 1_000_000L) throw new IOException("full");
                throw e;
            }
            synchronized (this) {
                s.put("got", got);
                if (size == 0) s.put("size", got);
            }
            if (size > 0 && got < size) throw new IOException("line");
            // A page of words in the place of a film.
            if (got < 60_000) {
                if (!to.delete()) to.deleteOnExit();
                throw new IOException("gone");
            }
            return "";
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        } finally {
            line.disconnect();
            synchronized (open) {
                open.clear();
            }
        }
    }
}
