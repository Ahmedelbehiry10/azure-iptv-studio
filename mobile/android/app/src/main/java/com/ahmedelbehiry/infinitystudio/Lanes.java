package com.ahmedelbehiry.infinitystudio;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.List;

/**
 * One film over several lines at once. Many servers give each line only so much, so two or three of them bring a film much sooner.
 * A server that refuses another line, or shuts the first one for it, is served with fewer from then on.
 */
final class Lanes {
    interface Way {
        /** Opens the film from one place up to, and without, another. */
        HttpURLConnection open(long from, long to) throws IOException;
    }

    interface Watch {
        boolean goes();

        /** How many lines may run now. */
        int most();

        void at(long got);

        /** What is still missing, to be written down: a film with holes cannot be known by its length. */
        void keep(List<long[]> left);
    }

    private final class Lane extends Thread {
        long at, end;
        int bad;
        boolean quit;
        volatile HttpURLConnection line;
        InputStream in;

        Lane() {
            super("saves-lane");
        }

        @Override
        public void run() {
            try {
                while (work(this)) if (bad > 0) sleep(500L * bad);
            } catch (InterruptedException stopped) {
                // The rest is left to the others.
            } finally {
                gone(this);
            }
        }
    }

    private final File to;
    private final long size, step;
    private final Way way;
    private final Watch watch;
    private final List<long[]> idle = new ArrayList<>();
    private final List<Lane> lanes = new ArrayList<>();
    private int most, breaks;
    private boolean stop;
    private String why = "line";

    /** `step` is the least that is worth a line of its own. */
    Lanes(File to, long size, long step, int most, Way way, Watch watch) {
        this.to = to;
        this.size = size;
        this.step = step;
        this.most = Math.max(1, most);
        this.way = way;
        this.watch = watch;
    }

    /** How many lines this server bore in the end. */
    synchronized int bore() {
        return most;
    }

    /** Brings what is missing. The first line stands already, at the beginning of the first gap. False when the person stopped it. */
    boolean bring(List<long[]> left, HttpURLConnection line, InputStream in) throws IOException {
        Lane first = new Lane();
        synchronized (this) {
            for (long[] l : left) if (l[1] > l[0]) idle.add(l.clone());
            if (idle.isEmpty()) return true;
            long[] l = idle.remove(0);
            first.at = l[0];
            first.end = l[1];
            first.line = line;
            first.in = in;
            lanes.add(first);
        }
        watch.keep(left());
        first.start();
        long more = System.currentTimeMillis() + 1200, kept = System.currentTimeMillis();
        try {
            while (true) {
                List<HttpURLConnection> shut = new ArrayList<>();
                boolean goes = watch.goes();
                int may = watch.most();
                synchronized (this) {
                    if (!goes) {
                        stop = true;
                        for (Lane l : lanes) shut.add(l.line);
                    } else if (lanes.isEmpty()) {
                        if (idle.isEmpty()) return true;
                        throw new IOException(why);
                    } else {
                        long t = System.currentTimeMillis();
                        if (lanes.size() > may && lanes.size() > 1) {
                            Lane last = lanes.get(lanes.size() - 1);
                            if (!last.quit) {
                                last.quit = true;
                                shut.add(last.line);
                            }
                        } else if (t >= more && lanes.size() < Math.min(most, may) && (!idle.isEmpty() || widest() != null)) {
                            Lane next = new Lane();
                            lanes.add(next);
                            next.start();
                            more = t + 1200;
                        }
                    }
                }
                // Outside of the lock: a line may take a while to close.
                for (HttpURLConnection s : shut) if (s != null) s.disconnect();
                if (!goes) {
                    for (Lane l : now()) l.join(3000);
                    return false;
                }
                watch.at(size - missing());
                if (System.currentTimeMillis() - kept > 10000) {
                    kept = System.currentTimeMillis();
                    watch.keep(left());
                }
                synchronized (this) {
                    if (!lanes.isEmpty()) wait(400);
                }
            }
        } catch (InterruptedException stopped) {
            synchronized (this) {
                stop = true;
            }
            Thread.currentThread().interrupt();
            return false;
        } finally {
            watch.at(size - missing());
            watch.keep(left());
        }
    }

    private synchronized List<Lane> now() {
        return new ArrayList<>(lanes);
    }

    private synchronized List<long[]> left() {
        List<long[]> out = new ArrayList<>();
        for (long[] l : idle) out.add(l.clone());
        for (Lane l : lanes) if (l.end > l.at) out.add(new long[]{l.at, l.end});
        out.sort((a, b) -> Long.compare(a[0], b[0]));
        return out;
    }

    private long missing() {
        long n = 0;
        for (long[] l : left()) n += l[1] - l[0];
        return n;
    }

    private Lane widest() {
        Lane best = null;
        for (Lane l : lanes) if (l.end - l.at >= 2 * step && (best == null || l.end - l.at > best.end - best.at)) best = l;
        return best;
    }

    /** The next gap for a line that has none: one that waits, or the second half of the longest that runs. */
    private synchronized boolean take(Lane l) {
        if (stop || l.quit || lanes.size() > most && lanes.get(0) != l) return false;
        if (!idle.isEmpty()) {
            long[] g = idle.remove(0);
            l.at = g[0];
            l.end = g[1];
            return true;
        }
        Lane from = widest();
        if (from == null || from == l) return false;
        l.end = from.end;
        l.at = from.end = from.at + (from.end - from.at) / 2;
        return true;
    }

    private boolean work(Lane l) {
        if (l.in == null && !take(l)) return false;
        boolean refused = false;
        try (RandomAccessFile out = new RandomAccessFile(to, "rw")) {
            if (l.in == null) {
                refused = true;
                l.line = way.open(l.at, l.end);
                if (l.line.getResponseCode() != 206 || !String.valueOf(l.line.getHeaderField("Content-Range")).matches("(?i)bytes\\s+" + l.at + "-\\d+/(" + size + "|\\*)")) throw new IOException("refused");
                l.in = l.line.getInputStream();
                refused = false;
            }
            out.seek(l.at);
            byte[] b = new byte[131072];
            while (true) {
                long room;
                synchronized (this) {
                    if (stop || l.quit) return false;
                    room = l.end - l.at;
                }
                if (room <= 0) break;
                int n = l.in.read(b, 0, (int) Math.min(room, b.length));
                if (n <= 0) throw new IOException("line");
                out.write(b, 0, n);
                synchronized (this) {
                    l.at += n;
                    l.bad = 0;
                }
            }
            close(l);
            return true;
        } catch (IOException | RuntimeException e) {
            close(l);
            synchronized (this) {
                if (stop || l.quit) return false;
                if (to.getParentFile() != null && to.getParentFile().getUsableSpace() < 1_000_000L) why = "full";
                l.bad++;
                breaks++;
                if (lanes.size() > 1 && (refused || breaks >= 3)) {
                    most = Math.max(1, lanes.size() - 1);
                    breaks = 0;
                    if (refused) return false;
                }
                if (l.bad >= 3) return false;
                if (l.end > l.at) idle.add(0, new long[]{l.at, l.end});
                l.at = l.end = 0;
                return true;
            }
        }
    }

    private static void close(Lane l) {
        HttpURLConnection line = l.line;
        l.in = null;
        l.line = null;
        if (line != null) line.disconnect();
    }

    private void gone(Lane l) {
        close(l);
        synchronized (this) {
            if (l.end > l.at) idle.add(0, new long[]{l.at, l.end});
            lanes.remove(l);
            notifyAll();
        }
    }
}
