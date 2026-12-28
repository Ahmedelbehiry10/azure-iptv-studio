package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebResourceResponse;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.SequenceInputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** What the page reads of the subscription, and the pictures of the films, made as small as they are shown. */
final class Library {
    private static final Set<String> ACTIONS = Set.of("get_vod_categories", "get_series_categories", "get_live_categories", "get_vod_streams", "get_series", "get_live_streams", "get_vod_info", "get_series_info", "get_short_epg");
    private static final Set<String> WORDS = Set.of("category_id", "vod_id", "series_id", "stream_id", "limit");
    /** The places that may be asked about a title, all of them open to everybody. Nothing of the person goes there. */
    private static final Set<String> OPEN = Set.of("www.wikidata.org", "query.wikidata.org", "ar.wikipedia.org", "en.wikipedia.org", "fr.wikipedia.org", "es.wikipedia.org", "it.wikipedia.org", "v3-cinemeta.strem.io", "api.tvmaze.com", "elcinema.com", "www.rottentomatoes.com", "api.mymemory.translated.net", "www.filgoal.com", "www.yallakora.com", "site.api.espn.com");
    /** The box of a television has a weak processor and little room: fewer pictures at once, and a smaller shelf of them. */
    private final boolean box;
    private final long room;
    private final ExecutorService lists = Executors.newFixedThreadPool(4), pictures, nets = Executors.newFixedThreadPool(6);
    private final Accounts accounts;
    private final File shelf;
    private int written;

    Library(Context app, Accounts accounts) {
        this.accounts = accounts;
        box = Hub.here(app);
        room = (box ? 160L : 320L) << 20;
        pictures = Executors.newFixedThreadPool(box ? 4 : 8);
        shelf = new File(app.getCacheDir(), "pictures");
        pictures.execute(this::tidy);
    }

    void close() {
        lists.shutdownNow();
        pictures.shutdownNow();
        nets.shutdownNow();
    }

    /** The page waits for an answer in the reading of it, so that no other request stands behind this one. */
    private static final class Later extends InputStream {
        private final Future<InputStream> work;
        private InputStream in;

        Later(Future<InputStream> work) {
            this.work = work;
        }

        private InputStream in() throws IOException {
            if (in == null) try {
                in = work.get();
            } catch (ExecutionException | InterruptedException | RuntimeException e) {
                throw new IOException("line", e);
            }
            return in;
        }

        @Override
        public int read() throws IOException {
            return in().read();
        }

        @Override
        public int read(byte[] to, int from, int most) throws IOException {
            return in().read(to, from, most);
        }

        // The page asks how much there is before it reads. Nothing is known yet.
        @Override
        public int available() {
            return 0;
        }

        @Override
        public void close() throws IOException {
            if (in != null) in.close();
            else work.cancel(true);
        }
    }

    private static WebResourceResponse later(String type, ExecutorService who, Callable<InputStream> work) {
        return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", Map.of("Cache-Control", type.startsWith("image/") ? "max-age=86400" : "no-store", "X-Content-Type-Options", "nosniff"), new Later(who.submit(work)));
    }

    /** Null when the page asks for something else. */
    WebResourceResponse answer(Uri url) {
        String path = url.getPath();
        if (path == null) return null;
        if (path.matches("/pic/\\d{2,4}")) {
            String from = url.getQueryParameter("u");
            int wide = Math.min(1600, Integer.parseInt(path.substring(5)));
            return from == null ? null : later("image/webp", pictures, () -> picture(from, wide));
        }
        if (path.equals("/net")) {
            String from = url.getQueryParameter("u");
            return from == null ? null : later("text/plain", nets, () -> open(from));
        }
        if (path.matches("/api/[0-9a-f]{12}/[a-z_]{4,24}")) {
            String[] p = path.split("/");
            return later("text/plain", lists, () -> list(p[2], p[3], url));
        }
        return null;
    }

    private static InputStream said(int status, String why) throws JSONException {
        return new ByteArrayInputStream((new JSONObject().put("status", status).put("why", why) + "\n").getBytes(StandardCharsets.UTF_8));
    }

    static boolean known(String address) {
        Uri to = Uri.parse(address);
        return "https".equals(to.getScheme()) && to.getPort() < 0 && to.getHost() != null && OPEN.contains(to.getHost());
    }

    private InputStream open(String address) throws JSONException {
        if (!known(address)) return said(0, "place");
        try {
            HttpURLConnection line = Net.open(address, Set.of(), Map.of("User-Agent", "Infinity-Studio/6.5", "Accept-Language", "ar,en;q=0.7"), 15000);
            int status = line.getResponseCode();
            if (!known(line.getURL().toString())) {
                line.disconnect();
                return said(0, "place");
            }
            InputStream of = status < 400 ? line.getInputStream() : line.getErrorStream();
            String wait = String.valueOf(line.getHeaderField("Retry-After"));
            byte[] head = (new JSONObject().put("status", status).put("wait", wait.matches("\\d{1,3}") ? Integer.parseInt(wait) : 0) + "\n").getBytes(StandardCharsets.UTF_8);
            return new SequenceInputStream(new ByteArrayInputStream(head), of == null ? new ByteArrayInputStream(new byte[0]) : of);
        } catch (IOException | RuntimeException e) {
            return said(0, "line");
        }
    }

    private InputStream list(String id, String action, Uri url) throws JSONException {
        JSONObject a = accounts.find(id);
        if (a == null) return said(0, "gone");
        try {
            String to;
            if ("list".equals(action) && "m3u".equals(a.getString("kind"))) to = a.getString("url");
            else if (ACTIONS.contains(action) && "xtream".equals(a.getString("kind"))) {
                StringBuilder s = new StringBuilder(Accounts.api(a, action));
                for (String k : url.getQueryParameterNames()) {
                    String v = url.getQueryParameter(k);
                    if (WORDS.contains(k) && v != null && v.matches("\\d{1,18}")) s.append('&').append(k).append('=').append(v);
                }
                to = s.toString();
            } else return said(0, "op");
            HttpURLConnection line = Net.open(to, accounts.hosts(), Collections.emptyMap(), 60000);
            int status = line.getResponseCode();
            if (status != 200) {
                line.disconnect();
                return said(status, "server");
            }
            return new SequenceInputStream(said(200, ""), line.getInputStream());
        } catch (IOException | RuntimeException e) {
            return said(0, "line");
        }
    }

    /* ---- the pictures ---- */

    private static String name(String of) {
        try {
            StringBuilder s = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(of.getBytes(StandardCharsets.UTF_8))) s.append(String.format("%02x", b));
            return s.substring(0, 40);
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** Sellers often write down the small copy of a picture. These two houses keep the large one beside it, under a name that can be told. */
    static String large(String from, int wide) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^(https?://image\\.tmdb\\.org/t/p/)w(\\d{2,4})(?:_and_h\\d+[a-z0-9_]*)?(/[\\w.-]+)$").matcher(from);
        if (m.matches()) {
            int size = wide <= 342 ? 342 : wide <= 500 ? 500 : wide <= 780 ? 780 : 1280;
            return Integer.parseInt(m.group(2)) >= size ? from : m.group(1) + "w" + size + m.group(3);
        }
        m = java.util.regex.Pattern.compile("^(https?://(?:m\\.media-amazon\\.com|[\\w-]+\\.ssl-images-amazon\\.com)/images/M/[\\w@-]+\\._V1_)(?:S[XY]|U[XY])(\\d{2,4})(?:_[\\w,]*)?(\\.jpg)$").matcher(from);
        if (m.matches() && Integer.parseInt(m.group(2)) < wide) return m.group(1) + "SX" + wide + m.group(3);
        return from;
    }

    /** The same picture for the views of a television. */
    InputStream small(String from, int wide) throws IOException {
        return picture(from, Math.min(1600, wide));
    }

    private InputStream picture(String from, int wide) throws IOException {
        File kept = new File(shelf, name("2 " + wide + " " + from));
        if (kept.length() > 0) {
            kept.setLastModified(System.currentTimeMillis());
            return new FileInputStream(kept);
        }
        byte[] raw;
        String large = large(from, wide);
        try {
            raw = bytes(large);
        } catch (IOException none) {
            if (large.equals(from)) throw none;
            raw = bytes(from);
        }
        BitmapFactory.Options how = new BitmapFactory.Options();
        how.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(raw, 0, raw.length, how);
        if (how.outWidth <= 0) throw new IOException("picture");
        how.inJustDecodeBounds = false;
        how.inSampleSize = 1;
        while (how.outWidth / (how.inSampleSize * 2) >= wide) how.inSampleSize *= 2;
        Bitmap whole = BitmapFactory.decodeByteArray(raw, 0, raw.length, how);
        if (whole == null) throw new IOException("picture");
        Bitmap made = whole.getWidth() <= wide ? whole : Bitmap.createScaledBitmap(whole, wide, Math.max(1, Math.round(whole.getHeight() * (wide / (float) whole.getWidth()))), true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        // WebP takes several times as long to write, which a weak processor feels at each new card.
        made.compress(box && !made.hasAlpha() ? Bitmap.CompressFormat.JPEG : webp(), 90, out);
        if (made != whole) whole.recycle();
        made.recycle();
        byte[] done = out.toByteArray();
        File part = new File(shelf, kept.getName() + "." + Thread.currentThread().getId());
        try (FileOutputStream to = new FileOutputStream(part)) {
            to.write(done);
        } catch (IOException full) {
            return new ByteArrayInputStream(done);
        }
        if (!part.renameTo(kept)) part.delete();
        synchronized (this) {
            if (++written % 400 == 0) pictures.execute(this::tidy);
        }
        return new ByteArrayInputStream(done);
    }

    @SuppressWarnings("deprecation")
    private static Bitmap.CompressFormat webp() {
        return Build.VERSION.SDK_INT >= 30 ? Bitmap.CompressFormat.WEBP_LOSSY : Bitmap.CompressFormat.WEBP;
    }

    private byte[] bytes(String from) throws IOException {
        HttpURLConnection line = Net.open(from, accounts.hosts(), Collections.emptyMap(), 15000);
        try (InputStream in = line.getInputStream()) {
            if (line.getResponseCode() != 200) throw new IOException("picture");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            for (int n; (n = in.read(part)) > 0; ) {
                out.write(part, 0, n);
                if (out.size() > 12 << 20) throw new IOException("too big");
            }
            return out.toByteArray();
        } finally {
            line.disconnect();
        }
    }

    /** Lets every picture go that was kept. They come again as they are seen. */
    void clean() {
        File[] all = shelf.listFiles();
        if (all != null) for (File one : all) one.delete();
    }

    /** Keeps the newest pictures, and lets the oldest go when they take too much of the phone. */
    private void tidy() {
        if (!shelf.isDirectory() && !shelf.mkdirs()) return;
        File[] all = shelf.listFiles();
        if (all == null) return;
        long[][] ages = new long[all.length][];
        for (int i = 0; i < all.length; i++) ages[i] = new long[]{all[i].lastModified(), all[i].length(), i};
        Arrays.sort(ages, (a, b) -> Long.compare(b[0], a[0]));
        long sum = 0;
        for (long[] one : ages) if ((sum += one[1]) > room) all[(int) one[2]].delete();
    }
}
