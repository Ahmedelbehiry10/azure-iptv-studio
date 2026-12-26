package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Test;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;

/** The film goes to televisions that are played by this test. */
public class TvTest {
    private static final String ME = "127.0.0.1";
    private static final byte[] FILM = film();
    private final List<Closeable> open = new ArrayList<>();
    private final List<JSONObject> told = Collections.synchronizedList(new ArrayList<>());

    private static byte[] film() {
        byte[] b = new byte[5000];
        for (int i = 0; i < b.length; i++) b[i] = (byte) (i * 7);
        System.arraycopy("\0\0\0\u0020ftypisom".getBytes(StandardCharsets.ISO_8859_1), 0, b, 0, 12);
        return b;
    }

    @After
    public void shut() throws IOException {
        for (Closeable c : open) c.close();
    }

    /** What stands for a server: gets the head and the body of a question, gives a whole answer. */
    interface Talk {
        byte[] answer(String head, String body) throws Exception;
    }

    private int serve(Talk talk) throws IOException {
        ServerSocket door = new ServerSocket(0, 20, InetAddress.getByName(ME));
        open.add(door);
        Thread t = new Thread(() -> {
            while (!door.isClosed()) try {
                Socket s = door.accept();
                new Thread(() -> {
                    try (s) {
                        InputStream in = new BufferedInputStream(s.getInputStream());
                        ByteArrayOutputStream head = new ByteArrayOutputStream();
                        for (int c; (c = in.read()) >= 0; ) {
                            head.write(c);
                            if (head.toString().endsWith("\r\n\r\n")) break;
                        }
                        String h = head.toString();
                        int n = h.matches("(?is).*content-length: *\\d+.*") ? Integer.parseInt(h.replaceAll("(?is).*content-length: *(\\d+).*", "$1")) : 0;
                        byte[] body = new byte[n];
                        new DataInputStream(in).readFully(body);
                        s.getOutputStream().write(talk.answer(h, new String(body, StandardCharsets.UTF_8)));
                        s.getOutputStream().flush();
                    } catch (Exception gone) {
                        // The other side has enough.
                    }
                }).start();
            } catch (IOException over) {
                return;
            }
        });
        t.setDaemon(true);
        t.start();
        return door.getLocalPort();
    }

    private static byte[] reply(int status, String type, byte[] body, String... more) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(("HTTP/1.1 " + status + " X\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nConnection: close\r\n" + String.join("", more) + "\r\n").getBytes());
        out.write(body);
        return out.toByteArray();
    }

    /** The server of a subscription: a film behind another address, and a channel that is a list of parts. */
    private int seller() throws IOException {
        return serve((h, b) -> {
            String path = h.split(" ")[1];
            if (path.equals("/movie/1.mp4")) return reply(302, "text/plain", new byte[0], "Location: /real.mp4\r\n");
            if (path.equals("/real.mp4")) {
                if (!h.toLowerCase().contains("range: bytes=")) return reply(200, "application/octet-stream", FILM, "Accept-Ranges: bytes\r\n");
                String[] r = h.replaceAll("(?is).*range: bytes=(\\d*-\\d*).*", "$1").split("-");
                int from = Integer.parseInt(r[0]), to = r.length > 1 ? Math.min(FILM.length - 1, Integer.parseInt(r[1])) : FILM.length - 1;
                return reply(206, "application/octet-stream", java.util.Arrays.copyOfRange(FILM, from, to + 1), "Content-Range: bytes " + from + "-" + to + "/" + FILM.length + "\r\n");
            }
            if (path.equals("/live/2.m3u8")) return reply(200, "text/plain", "#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI=\"key.bin\"\n#EXTINF:4,\npart1.ts?a=1\n".getBytes());
            if (path.startsWith("/live/part1.ts")) return reply(200, "video/mp2t", new byte[]{0x47, 1, 2});
            return reply(404, "text/plain", new byte[0]);
        });
    }

    private static HttpURLConnection get(String to, String range) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(to).openConnection();
        c.setInstanceFollowRedirects(false);
        if (range != null) c.setRequestProperty("Range", range);
        return c;
    }

    private static HttpURLConnection post(String to, String body) throws IOException {
        HttpURLConnection c = get(to, null);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.getOutputStream().write(body.getBytes());
        return c;
    }

    private static byte[] all(HttpURLConnection c) throws IOException {
        return c.getInputStream().readAllBytes();
    }

    private JSONObject until(Predicate<JSONObject> right) throws InterruptedException {
        for (int i = 0; i < 300; i++) {
            synchronized (told) {
                for (JSONObject o : told) if (right.test(o)) return o;
            }
            Thread.sleep(50);
        }
        throw new AssertionError("never told: " + told);
    }

    private Tv tv() {
        Tv tv = new Tv(name -> ("file " + name).getBytes(), (event, text) -> {
            try {
                told.add(event.equals("tv-refused") ? new JSONObject().put("event", event) : new JSONObject(text).put("event", event));
            } catch (org.json.JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
        });
        open.add(tv::close);
        return tv;
    }

    private void play(Tv tv, String token, Tv.Device d, boolean live, double at, String... ways) throws IOException {
        d.local = InetAddress.getByName(ME);
        d.bits = 8;
        d.id = d.kind;
        tv.seen.put(d.id, d);
        tv.play(d.id, token, "A & <B>", live, at, 5400, List.of(ways), Map.of(), Set.of(ME));
    }

    @Test
    public void relayGivesOnlyWhatIsAsked() throws Exception {
        String at = "http://" + ME + ":" + seller();
        Relay.Source s = Relay.find(List.of(at + "/none", at + "/movie/1.mp4"), false, Map.of(), Set.of(ME));
        assertEquals("video/mp4", s.mime);
        Relay r = new Relay(InetAddress.getByName(ME), ME, null);
        open.add(r::close);
        String film = r.film(s);
        assertFalse(film.contains("movie"));
        HttpURLConnection part = get(film, "bytes=100-199");
        assertEquals(206, part.getResponseCode());
        assertEquals("bytes 100-199/5000", part.getHeaderField("Content-Range"));
        assertArrayEquals(java.util.Arrays.copyOfRange(FILM, 100, 200), all(part));
        assertArrayEquals(FILM, all(get(film, null)));
        assertEquals(404, get(film + "x", null).getResponseCode());
        r.guest = "10.0.0.9";
        assertEquals(404, get(film, null).getResponseCode());
        r.guest = ME;
        String list = r.film(Relay.find(List.of(at + "/live/2.m3u8"), true, Map.of(), Set.of(ME)));
        assertEquals(404, get(film, null).getResponseCode());
        String text = new String(all(get(list, null)));
        assertTrue(text, text.contains("URI=\"" + r.base));
        assertFalse(text, text.contains("part1"));
        String first = text.trim().substring(text.trim().lastIndexOf('\n') + 1);
        assertArrayEquals(new byte[]{0x47, 1, 2}, all(get(first, null)));
    }

    @Test
    public void nobodyIsSentIntoTheHome() throws Exception {
        String at = "http://" + ME + ":" + seller();
        try {
            Relay.find(List.of(at + "/movie/1.mp4"), false, Map.of(), Set.of());
        } catch (IOException e) {
            assertEquals("inside", e.getMessage());
            return;
        }
        throw new AssertionError("open");
    }

    @Test
    public void dlnaPlaysFromThePlaceAndObeys() throws Exception {
        String at = "http://" + ME + ":" + seller();
        List<String> said = Collections.synchronizedList(new ArrayList<>());
        String[] state = {"STOPPED"};
        int port = serve((h, b) -> {
            if (h.startsWith("GET /about.xml")) {
                StringBuilder all = new StringBuilder("<?xml version=\"1.0\"?><root><device><friendlyName>Room &amp; TV</friendlyName><serviceList>");
                for (String n : new String[]{"AVTransport", "RenderingControl", "ConnectionManager"}) all.append("<service><serviceType>urn:schemas-upnp-org:service:").append(n).append(":1</serviceType><controlURL>/").append(n).append("</controlURL></service>");
                return reply(200, "text/xml", (all + "</serviceList></device></root>").getBytes());
            }
            String what = h.replaceAll("(?is).*soapaction: *\"[^#]*#(\\w+)\".*", "$1"), more = "";
            said.add(what + " " + b.replaceAll("(?s).*<InstanceID>0</InstanceID>|</u:.*", ""));
            if (what.equals("SetAVTransportURI")) {
                String film = Dlna.tag(b, "CurrentURI");
                new Thread(() -> {
                    try {
                        all(get(film, "bytes=0-99"));
                    } catch (IOException e) {
                        said.add("no film " + e);
                    }
                }).start();
            }
            if (what.equals("Play")) state[0] = "PLAYING";
            if (what.equals("Pause")) state[0] = "PAUSED_PLAYBACK";
            if (what.equals("GetTransportInfo")) more = "<CurrentTransportState>" + state[0] + "</CurrentTransportState>";
            if (what.equals("GetPositionInfo")) more = "<TrackDuration>1:30:00</TrackDuration><RelTime>0:10:05</RelTime>";
            if (what.equals("GetVolume")) more = "<CurrentVolume>21</CurrentVolume>";
            if (what.equals("GetProtocolInfo")) more = "<Sink>http-get:*:video/mp4:*,http-get:*:video/x-mkv:*</Sink>";
            return reply(200, "text/xml", ("<s:Envelope><s:Body><u:R>" + more + "</u:R></s:Body></s:Envelope>").getBytes());
        });
        Tv.Device d = Dlna.read("http://" + ME + ":" + port + "/about.xml", ME);
        assertNotNull(d);
        assertEquals("Room & TV", d.name);
        assertEquals("video/x-mkv", Dlna.mime("video/x-matroska", d.takes));
        assertNull(Dlna.read("http://" + ME + ":" + port + "/about.xml", "10.0.0.1"));
        Tv tv = tv();
        play(tv, "7", d, false, 600, at + "/movie/1.mp4");
        JSONObject on = until(o -> o.optBoolean("playing") && o.optInt("v") == 21 && o.optDouble("t") == 605);
        assertEquals("7", on.getString("token"));
        assertEquals(5400, on.getDouble("d"), 0);
        assertTrue(said.toString(), said.stream().anyMatch(x -> x.startsWith("Seek") && x.contains("00:10:00")));
        assertTrue(said.toString(), said.stream().anyMatch(x -> x.startsWith("SetAV") && x.contains("A &amp;amp; &amp;lt;B")));
        assertTrue(said.toString(), said.stream().noneMatch(x -> x.startsWith("no film") || x.contains("/movie/")));
        tv.act("pause", 0);
        until(o -> !o.optBoolean("want", true));
        tv.act("louder", 5);
        until(o -> o.optInt("v") == 26);
        tv.stop();
        assertFalse(tv.on());
        for (int i = 0; i < 60 && !said.toString().contains("Stop "); i++) Thread.sleep(50);
        assertTrue(said.toString(), said.toString().contains("Stop "));
    }

    @Test
    public void castPlaysTriesAnotherNameAndTellsTheEnd() throws Exception {
        String at = "http://" + ME + ":" + seller();
        File store = File.createTempFile("tv-keys", ".p12");
        assertTrue(store.delete());
        Process made = new ProcessBuilder(System.getProperty("java.home") + "/bin/keytool", "-genkeypair", "-alias", "tv", "-keyalg", "RSA", "-dname", "CN=tv", "-storetype", "PKCS12", "-keystore", store.getPath(), "-storepass", "test12", "-keypass", "test12").redirectErrorStream(true).start();
        made.getInputStream().readAllBytes();
        assertEquals(0, made.waitFor());
        KeyStore keys = KeyStore.getInstance("PKCS12");
        try (InputStream in = new FileInputStream(store)) {
            keys.load(in, "test12".toCharArray());
        }
        store.deleteOnExit();
        KeyManagerFactory who = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        who.init(keys, "test12".toCharArray());
        SSLContext safe = SSLContext.getInstance("TLS");
        safe.init(who.getKeyManagers(), null, null);
        ServerSocket door = safe.getServerSocketFactory().createServerSocket(0, 5, InetAddress.getByName(ME));
        open.add(door);
        List<JSONObject> said = Collections.synchronizedList(new ArrayList<>());
        String[] now = {"PLAYING", ""};
        String ns = "urn:x-cast:com.google.cast.";
        Thread t = new Thread(() -> {
            while (!door.isClosed()) try (Socket s = door.accept()) {
                DataInputStream in = new DataInputStream(s.getInputStream());
                while (true) {
                    byte[] b = new byte[in.readInt()];
                    in.readFully(b);
                    String[] m = Cast.unpack(b);
                    JSONObject ask = new JSONObject(m[6]);
                    said.add(ask);
                    String type = ask.getString("type"), channel = "media";
                    JSONObject back = null;
                    if (type.equals("LAUNCH")) {
                        channel = "receiver";
                        back = new JSONObject().put("type", "RECEIVER_STATUS").put("status", new JSONObject().put("volume", new JSONObject().put("level", .4)).put("applications", new JSONArray().put(new JSONObject().put("appId", "CC1AD845").put("transportId", "web-1"))));
                    }
                    if (type.equals("PAUSE")) now[0] = "PAUSED";
                    if (type.equals("LOAD") || type.equals("GET_STATUS") || type.equals("PAUSE")) back = new JSONObject().put("type", "MEDIA_STATUS").put("status", new JSONArray().put(new JSONObject().put("mediaSessionId", 5).put("playerState", now[0]).put("idleReason", now[1]).put("currentTime", 61).put("media", new JSONObject().put("duration", 90))));
                    if (type.equals("LOAD") && ask.getJSONObject("media").getString("contentType").contains("matroska")) back = new JSONObject().put("type", "LOAD_FAILED");
                    if (back != null) {
                        s.getOutputStream().write(Cast.pack(m[3], m[2], ns + channel, back.toString()));
                        s.getOutputStream().flush();
                    }
                }
            } catch (Exception over) {
                // The next line, or the end.
            }
        });
        t.setDaemon(true);
        t.start();
        // The film is an MKV by its first bytes.
        int port = serve((h, b) -> reply(200, "video/x-matroska", new byte[]{0x1a, 0x45, (byte) 0xdf, (byte) 0xa3, 0, 0, 0, 0}));
        Tv.Device d = new Tv.Device();
        d.kind = "cast";
        d.name = "Cast";
        d.ip = ME;
        d.port = door.getLocalPort();
        Tv tv = tv();
        play(tv, "3", d, false, 60, "http://" + ME + ":" + port + "/1.mkv");
        JSONObject on = until(o -> o.optBoolean("playing"));
        assertEquals(40, on.getInt("v"));
        assertTrue(on.getDouble("t") >= 60);
        List<JSONObject> loads = new ArrayList<>();
        synchronized (said) {
            for (JSONObject o : said) if (o.getString("type").equals("LOAD")) loads.add(o);
        }
        assertEquals(2, loads.size());
        assertEquals("video/mp4", loads.get(1).getJSONObject("media").getString("contentType"));
        assertEquals(60, loads.get(1).getDouble("currentTime"), 0);
        tv.act("pause", 0);
        until(o -> !o.optBoolean("want", true));
        for (int i = 0; i < 100 && !said.toString().contains("\"PAUSE\""); i++) Thread.sleep(50);
        Thread.sleep(300);
        now[0] = "IDLE";
        now[1] = "FINISHED";
        until(o -> o.optBoolean("ended"));
        assertFalse(tv.on());
    }

    @Test
    public void browserNeedsTheCode() throws Exception {
        String at = "http://" + ME + ":" + seller();
        Tv.Device d = new Tv.Device();
        d.kind = "browser";
        d.name = "Browser";
        d.ip = "";
        Tv tv = tv();
        play(tv, "9", d, true, 0, at + "/live/3.ts", at + "/live/2.m3u8");
        JSONObject code = until(o -> "tv-code".equals(o.optString("event")));
        String home = code.getString("at");
        assertTrue(new String(all(get(home + "/", null))).contains("name=code"));
        String right = code.getString("code");
        assertEquals(403, post(home + "/pair", "code=" + (right.equals("111111") ? "222222" : "111111")).getResponseCode());
        HttpURLConnection in = post(home + "/pair", "code=" + right);
        assertEquals(303, in.getResponseCode());
        String page = home + in.getHeaderField("Location"), html = new String(all(get(page, null)));
        assertTrue(html, html.contains("\"list\":true"));
        String root = page.substring(0, page.lastIndexOf('/') + 1);
        assertEquals("file tv-page.js", new String(all(get(root + "page.js", null))));
        String film = new JSONObject(html.replaceAll("(?s).*AZURE=(\\{.*?\\})</script>.*", "$1")).getString("url");
        assertTrue(new String(all(get(film, null))).startsWith("#EXTM3U"));
        all(post(root + "state", "p=12.5&paused=0&busy=0&ended=0&v=80&m=0&error=0"));
        until(o -> o.optBoolean("playing") && o.optInt("v") == 80);
        tv.act("pause", 0);
        String orders = "";
        for (int i = 0; i < 40 && !orders.contains("pause"); i++) {
            Thread.sleep(50);
            orders += new String(all(post(root + "state", "p=13&paused=0&error=0")));
        }
        assertTrue(orders, orders.contains("\"pause\":1"));
        // The next film goes to the same page without the code.
        play(tv, "10", d, false, 30, at + "/movie/1.mp4");
        orders = "";
        for (int i = 0; i < 60 && !orders.contains("load"); i++) {
            Thread.sleep(50);
            orders += new String(all(post(root + "state", "p=13&paused=0&error=0")));
        }
        assertTrue(orders, orders.contains("\"load\":") && orders.contains("\"at\":30"));
        all(post(root + "state", "p=30&paused=0&error=1"));
        until(o -> "format".equals(o.optString("error")));
    }

    @Test
    public void anAnswerOfAChromecastIsRead() {
        byte[] q = Tv.question("_googlecast._tcp.local");
        assertEquals(12 + 24 + 4, q.length);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] head = {0, 0, (byte) 0x84, 0, 0, 0, 0, 2, 0, 0, 0, 0};
        b.writeBytes(head);
        b.writeBytes("\3one\13_googlecast\4_tcp\5local\0".getBytes(StandardCharsets.ISO_8859_1));
        b.writeBytes(new byte[]{0, 33, 0, 1, 0, 0, 0, 9, 0, 8, 0, 0, 0, 0, 0x1f, 0x49, 1, 0});
        b.writeBytes(new byte[]{(byte) 0xc0, 12, 0, 16, 0, 1, 0, 0, 0, 9, 0, 8});
        b.writeBytes("\7fn=Room".getBytes(StandardCharsets.ISO_8859_1));
        List<Tv.Device> all = Tv.answers(b.toByteArray());
        assertEquals(2, all.size());
        assertEquals(8009, all.get(0).port);
        assertEquals("Room", all.get(1).name);
        assertEquals(all.get(0).id, all.get(1).id);
        assertTrue(Tv.answers(new byte[]{1, 2, 3}).isEmpty());
    }

    @Test
    public void namesOfTheHome() throws Exception {
        InetAddress a = InetAddress.getByName("192.168.1.7");
        assertTrue(Relay.near(a, InetAddress.getByName("192.168.1.250"), 24));
        assertFalse(Relay.near(a, InetAddress.getByName("192.168.2.7"), 24));
        assertEquals("01:02:03", Dlna.clock(3723.9));
        assertEquals(3723, Dlna.seconds("1:02:03"), 0);
        assertEquals(-1, Dlna.seconds("NOT_IMPLEMENTED"), 0);
    }
}
