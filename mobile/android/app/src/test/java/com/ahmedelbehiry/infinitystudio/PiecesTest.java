package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Films that come as a list of pieces, from a server that is played here. */
public class PiecesTest {
    private static final String ME = "127.0.0.1";
    @Rule
    public final TemporaryFolder folder = new TemporaryFolder();
    private final Map<String, byte[]> files = new ConcurrentHashMap<>();
    private final Map<String, Integer> broken = new ConcurrentHashMap<>();
    private final List<String> asked = Collections.synchronizedList(new ArrayList<>());
    private ServerSocket door;
    private String base;
    private File home;
    private boolean goes = true;
    private long got, size;

    @Before
    public void begin() throws IOException {
        home = new File(folder.getRoot(), "film");
        door = new ServerSocket(0, 20, InetAddress.getByName(ME));
        base = "http://" + ME + ":" + door.getLocalPort() + "/";
        Thread t = new Thread(() -> {
            while (!door.isClosed()) try (Socket s = door.accept()) {
                BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.ISO_8859_1));
                String way = in.readLine().split(" ")[1].substring(1), range = "";
                for (String l; (l = in.readLine()) != null && !l.isEmpty(); ) if (l.toLowerCase().startsWith("range: bytes=")) range = l.substring(13);
                asked.add(way + (range.isEmpty() ? "" : " " + range));
                byte[] b = files.get(way);
                int left = broken.getOrDefault(way, 0);
                if (left > 0) broken.put(way, left - 1);
                if (b == null || left > 0) {
                    s.getOutputStream().write("HTTP/1.1 403 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1));
                    continue;
                }
                String head = "200 OK";
                if (!range.isEmpty()) {
                    String[] r = range.split("-");
                    b = java.util.Arrays.copyOfRange(b, Integer.parseInt(r[0]), Integer.parseInt(r[1]) + 1);
                    head = "206 Partial Content";
                }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                out.writeBytes(("HTTP/1.1 " + head + "\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
                out.writeBytes(b);
                s.getOutputStream().write(out.toByteArray());
                s.getOutputStream().flush();
            } catch (IOException | RuntimeException next) {
                // The next question.
            }
        });
        t.setDaemon(true);
        t.start();
    }

    @After
    public void shut() throws IOException {
        door.close();
    }

    private void put(String name, String text) {
        files.put(name, text.getBytes(StandardCharsets.UTF_8));
    }

    private boolean bring(String name) throws IOException {
        return bring(name, 0, 0);
    }

    private boolean bring(String name, int tall, long rate) throws IOException {
        return new Pieces(home, tall, rate, (address, more) -> Net.open(address, Set.of(ME), new HashMap<>(more), 5000), new Pieces.Watch() {
            @Override
            public boolean goes() {
                return goes;
            }

            @Override
            public void at(long a, long b) {
                got = a;
                size = b;
            }

            @Override
            public long room() {
                return Long.MAX_VALUE;
            }
        }).bring(new URL(base + name), new String(files.get(name), StandardCharsets.UTF_8));
    }

    private String text(String name) throws IOException {
        return new String(Files.readAllBytes(new File(home, name).toPath()), StandardCharsets.UTF_8);
    }

    @Test
    public void theBestPictureWithItsVoicesAndItsKey() throws IOException {
        put("a/master.m3u8", "\ufeff#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"x\",NAME=\"Arabic, one\",LANGUAGE=\"ar\",DEFAULT=YES,URI=\"ar.m3u8?t=1\"\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID=\"w\",NAME=\"Words\",URI=\"none.m3u8\"\n"
                + "#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=640x360,AUDIO=\"x\"\nlow.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080,CODECS=\"avc1.640028,mp4a.40.2\",AUDIO=\"x\",SUBTITLES=\"w\"\nhigh.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=19000000,RESOLUTION=3840x2160,AUDIO=\"x\"\nhuge.m3u8\n");
        put("a/high.m3u8", "#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXT-X-MEDIA-SEQUENCE:7\n#EXT-X-KEY:METHOD=AES-128,URI=\"/k?id=1\"\n#EXTINF:10,\n/b/one.ts?token=1\n#EXTINF:9.5,\ntwo.ts\n#EXT-X-ENDLIST\n");
        put("a/ar.m3u8?t=1", "#EXTM3U\n#EXTINF:10,\nar1.aac\n#EXT-X-ENDLIST\n");
        put("k?id=1", "0123456789abcdef");
        put("b/one.ts?token=1", "picture one");
        put("a/two.ts", "picture two");
        put("a/ar1.aac", "voice");
        assertTrue(bring("a/master.m3u8"));
        String top = text(Pieces.LIST), film = text("v.m3u8");
        assertTrue(top, top.contains("RESOLUTION=1920x1080") && top.contains("NAME=\"Arabic, one\"") && top.contains("URI=\"a0.m3u8\"") && !top.contains("SUBTITLES"));
        assertTrue(film, film.contains("#EXT-X-MEDIA-SEQUENCE:7") && film.contains("URI=\"vk0.key\"") && film.contains("\nv7.ts\n") && film.contains("\nv8.ts\n") && film.endsWith("#EXT-X-ENDLIST\n"));
        assertFalse(top + film + text("a0.m3u8"), (top + film + text("a0.m3u8")).contains("http") || film.contains("token"));
        assertEquals("picture one", text("v7.ts"));
        assertEquals("0123456789abcdef", text("vk0.key"));
        assertEquals("voice", text("a0" + "0.aac"));
        assertEquals(got, size);
        assertFalse(asked.toString(), asked.contains("a/low.m3u8") || asked.contains("a/huge.m3u8"));
    }

    @Test
    public void thePictureThatWasChosen() throws IOException {
        put("top.m3u8", "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=640x360\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2500000,AVERAGE-BANDWIDTH=2000000,RESOLUTION=1280x534\nb.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x800\nc.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=90000,CODECS=\"mp4a.40.2\"\nd.m3u8\n");
        for (String n : new String[]{"a", "b", "c"}) {
            put(n + ".m3u8", "#EXTM3U\n#EXTINF:4,\n" + n + ".ts\n#EXT-X-ENDLIST\n");
            put(n + ".ts", "picture " + n);
        }
        List<long[]> all = Pieces.offers(new String(files.get("top.m3u8"), StandardCharsets.UTF_8));
        assertEquals(3, all.size());
        assertEquals(1080, all.get(0)[0]);
        assertEquals(720, all.get(1)[0]);
        assertEquals(2000000, all.get(1)[2]);
        assertTrue(bring("top.m3u8", 720, 0));
        assertEquals("picture b", text("v0.ts"));
        // Another choice does not take the pieces of the first, though it has as many.
        assertTrue(bring("top.m3u8", 0, 0));
        assertEquals("picture c", text("v0.ts"));
        assertTrue(bring("top.m3u8", 1080, 900000));
        assertEquals("picture a", text("v0.ts"));
        assertTrue(bring("top.m3u8", 240, 0));
        assertEquals("picture a", text("v0.ts"));
    }

    @Test
    public void partsOfOneFile() throws IOException {
        put("one.mp4", "HEADaaaabbbbbbcc");
        put("list.m3u8", "#EXTM3U\n#EXT-X-MAP:URI=\"one.mp4\",BYTERANGE=\"4@0\"\n#EXTINF:4,\n#EXT-X-BYTERANGE:4@4\none.mp4\n#EXTINF:4,\n#EXT-X-BYTERANGE:6\none.mp4\n#EXT-X-DISCONTINUITY\n#EXTINF:2,\n#EXT-X-BYTERANGE:2\none.mp4\n#EXT-X-ENDLIST\n");
        assertTrue(bring("list.m3u8"));
        assertEquals("HEAD", text("vm0.mp4"));
        assertEquals("aaaa", text("v0.mp4"));
        assertEquals("bbbbbb", text("v1.mp4"));
        assertEquals("cc", text("v2.mp4"));
        String film = text("v.m3u8");
        assertTrue(film, film.contains("#EXT-X-MAP:URI=\"vm0.mp4\"") && film.contains("#EXT-X-DISCONTINUITY\n") && !film.contains("BYTERANGE"));
    }

    @Test
    public void whatIsThereIsNotAskedForAgain() throws IOException {
        put("list.m3u8", "#EXTM3U\n#EXTINF:4,\na.ts\n#EXTINF:4,\nb.ts\n#EXT-X-ENDLIST\n");
        put("a.ts", "first");
        try {
            bring("list.m3u8");
            fail("a piece is not there");
        } catch (IOException e) {
            assertEquals("server", e.getMessage());
        }
        assertFalse(new File(home, Pieces.LIST).exists());
        asked.clear();
        put("b.ts", "second");
        broken.put("b.ts", 2);
        assertTrue(bring("list.m3u8"));
        assertFalse(asked.contains("a.ts"));
        assertEquals("second", text("v1.ts"));
        assertEquals(11, got);
        // Another copy of the film begins from nothing.
        put("list.m3u8", "#EXTM3U\n#EXTINF:4,\nb.ts\n#EXT-X-ENDLIST\n");
        assertTrue(bring("list.m3u8"));
        assertEquals("second", text("v0.ts"));
        assertFalse(new File(home, "v1.ts").exists());
    }

    @Test
    public void aStopAndAProtectedFilm() throws IOException {
        put("list.m3u8", "#EXTM3U\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST\n");
        put("a.ts", "first");
        goes = false;
        assertFalse(bring("list.m3u8"));
        goes = true;
        put("shut.m3u8", "#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"skd://x\",KEYFORMAT=\"com.apple.streamingkeydelivery\"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST\n");
        try {
            bring("shut.m3u8");
            fail("protected");
        } catch (IOException e) {
            assertEquals("format", e.getMessage());
        }
    }

    @Test
    public void manyPiecesAtOnce() throws IOException {
        StringBuilder l = new StringBuilder("#EXTM3U\n");
        int all = 0;
        for (int k = 0; k < 60; k++) {
            l.append("#EXTINF:4,\np").append(k).append(".ts\n");
            put("p" + k + ".ts", "piece " + k);
            all += ("piece " + k).length();
        }
        put("list.m3u8", l + "#EXT-X-ENDLIST\n");
        broken.put("p9.ts", 2);
        broken.put("p33.ts", 1);
        assertTrue(bring("list.m3u8"));
        for (int k = 0; k < 60; k++) assertEquals("piece " + k, text("v" + k + ".ts"));
        assertEquals(all, got);
        assertEquals(63 , asked.size());
    }
}
