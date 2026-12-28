package com.ahmedelbehiry.infinitystudio;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.MalformedURLException;
import java.net.URL;
import java.util.Map;
import java.util.Set;

/** Asks a server for something, and follows it where it points to, but never into the home network. */
final class Net {
    static final String AGENT = "Mozilla/5.0 (Linux; Android " + android.os.Build.VERSION.RELEASE + ") InfinityStudio/1.0";

    private Net() {}

    /** Some servers write their port twice when they point to another address. */
    static URL address(URL from, String text) throws MalformedURLException {
        String s = text.trim().replaceFirst("^(https?://[^/?#:]+(:\\d+))\\2+(?=[/?#]|$)", "$1");
        URL to = from == null ? new URL(s) : new URL(from, s);
        if (!to.getProtocol().matches("https?") || to.getHost().isEmpty() || to.getUserInfo() != null) throw new MalformedURLException("address");
        return to;
    }

    /** `trusted` are the servers that the person wrote down. Only these may stand in the home network. */
    private static void check(URL to, Set<String> trusted) throws IOException {
        if (trusted.contains(to.getHost())) return;
        for (InetAddress a : InetAddress.getAllByName(to.getHost()))
            if (a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress() || (a.getAddress().length == 16 && (a.getAddress()[0] & 0xfe) == 0xfc))
                throw new IOException("inside");
    }

    static HttpURLConnection open(String text, Set<String> trusted, Map<String, String> headers, int patience) throws IOException {
        URL to = address(null, text);
        for (int step = 0; step < 7; step++) {
            check(to, trusted);
            HttpURLConnection line = (HttpURLConnection) to.openConnection();
            line.setInstanceFollowRedirects(false);
            line.setConnectTimeout(12000);
            line.setReadTimeout(patience);
            line.setRequestProperty("User-Agent", AGENT);
            for (Map.Entry<String, String> h : headers.entrySet()) line.setRequestProperty(h.getKey(), h.getValue());
            int status = line.getResponseCode();
            if (status < 301 || status > 308 || status == 304 || status == 306) return line;
            String next = line.getHeaderField("Location");
            line.disconnect();
            if (next == null) throw new IOException("nowhere");
            to = address(to, next);
        }
        throw new IOException("round and round");
    }

    /** Answers of a server that may give the film a moment later, such as one that allows a single line and still counts the last. */
    static boolean busy(int status) {
        return status == 403 || status == 429 || status == 456 || status == 458 || status >= 500;
    }

    /** The address where a film really is, for a player that does not understand how the server points to it. */
    static String land(String text, Set<String> trusted, Map<String, String> headers) {
        HttpURLConnection line = null;
        try {
            line = open(text, trusted, headers, 12000);
            return line.getResponseCode() < 400 ? line.getURL().toString() : text;
        } catch (IOException | RuntimeException e) {
            return text;
        } finally {
            if (line != null) line.disconnect();
        }
    }
}
