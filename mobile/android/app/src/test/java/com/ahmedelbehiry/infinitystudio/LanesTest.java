package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicInteger;

/** One film over several lines, from a server that is played here. Each of its lines is slow. */
public class LanesTest {
    @Rule
    public final TemporaryFolder folder = new TemporaryFolder();
    private final byte[] film = new byte[6_000_000];
    private final AtomicInteger open = new AtomicInteger();
    private final List<String> asked = Collections.synchronizedList(new ArrayList<>());
    private volatile int allowed = 9, high;
    private volatile long stopAt = Long.MAX_VALUE;
    private volatile List<long[]> left = new ArrayList<>();
    private volatile long got;
    private ServerSocket door;
    private String way;
    private File to;

    @Before
    public void begin() throws IOException {
        new Random(7).nextBytes(film);
        to = new File(folder.getRoot(), "one.film");
        door = new ServerSocket(0, 20, InetAddress.getByName("127.0.0.1"));
        way = "http://127.0.0.1:" + door.getLocalPort() + "/film";
        Thread t = new Thread(() -> {
            while (!door.isClosed()) try {
                Socket s = door.accept();
                new Thread(() -> serve(s)).start();
            } catch (IOException next) {
                // The door is shut, or the next question comes.
            }
        });
        t.setDaemon(true);
        t.start();
    }

    private void serve(Socket s) {
        int now = open.incrementAndGet();
        high = Math.max(high, now);
        try (s) {
            BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.ISO_8859_1));
            String range = "";
            for (String l; (l = in.readLine()) != null && !l.isEmpty(); ) if (l.toLowerCase().startsWith("range: bytes=")) range = l.substring(13);
            asked.add(range);
            OutputStream out = s.getOutputStream();
            if (now > allowed) {
                out.write("HTTP/1.1 403 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1));
                return;
            }
            String[] r = range.split("-");
            int from = Integer.parseInt(r[0]), end = r.length > 1 && !r[1].isEmpty() ? Integer.parseInt(r[1]) + 1 : film.length;
            out.write(("HTTP/1.1 206 Partial\r\nContent-Range: bytes " + from + "-" + (end - 1) + "/" + film.length + "\r\nContent-Length: " + (end - from) + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
            for (int n; from < end; from += n) {
                n = Math.min(40_000, end - from);
                out.write(film, from, n);
                out.flush();
                Thread.sleep(40);
            }
        } catch (IOException | InterruptedException gone) {
            // The other side has what it wanted.
        } finally {
            open.decrementAndGet();
        }
    }

    @After
    public void shut() throws IOException {
        door.close();
    }

    private HttpURLConnection line(long from, long end) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(way).openConnection();
        c.setReadTimeout(5000);
        c.setRequestProperty("Range", "bytes=" + from + "-" + (end - 1));
        return c;
    }

    private Lanes lanes(int most) {
        return new Lanes(to, film.length, 300_000, most, this::line, new Lanes.Watch() {
            @Override
            public boolean goes() {
                return got < stopAt;
            }

            @Override
            public int most() {
                return most;
            }

            @Override
            public void at(long n) {
                got = n;
            }

            @Override
            public void keep(List<long[]> l) {
                left = l;
            }
        });
    }

    private boolean bring(Lanes l, List<long[]> gaps) throws IOException {
        HttpURLConnection first = line(gaps.get(0)[0], film.length);
        return l.bring(gaps, first, first.getInputStream());
    }

    private static List<long[]> all(long end) {
        List<long[]> l = new ArrayList<>();
        l.add(new long[]{0, end});
        return l;
    }

    @Test(timeout = 60000)
    public void severalLinesMakeOneFilm() throws IOException {
        assertTrue(bring(lanes(3), all(film.length)));
        assertArrayEquals(film, Files.readAllBytes(to.toPath()));
        assertTrue(left.isEmpty());
        assertEquals(film.length, got);
        assertTrue(asked.toString(), high >= 3 && asked.size() >= 3);
    }

    @Test(timeout = 60000)
    public void aServerThatAllowsOneLine() throws IOException {
        allowed = 1;
        Lanes l = lanes(3);
        assertTrue(bring(l, all(film.length)));
        assertArrayEquals(film, Files.readAllBytes(to.toPath()));
        assertEquals(1, l.bore());
        // The refused one, the second half, and perhaps the second half again while the server still counts the first.
        assertTrue(asked.toString(), asked.size() <= 5);
    }

    @Test(timeout = 60000)
    public void aStopWithHolesGoesOn() throws IOException {
        stopAt = 3_600_000;
        assertFalse(bring(lanes(3), all(film.length)));
        assertTrue("" + left.size(), left.size() > 1);
        long rest = 0;
        for (long[] g : left) rest += g[1] - g[0];
        assertEquals(film.length - got, rest);
        stopAt = Long.MAX_VALUE;
        assertTrue(bring(lanes(2), left));
        assertArrayEquals(film, Files.readAllBytes(to.toPath()));
    }

    @Test
    public void asManyLinesAsTheSubscriptionHas() {
        assertEquals(1, Saves.lanes(1, false));
        assertEquals(1, Saves.lanes(2, true));
        assertEquals(2, Saves.lanes(2, false));
        assertEquals(4, Saves.lanes(10, false));
        assertEquals(3, Saves.lanes(0, false));
    }
}
