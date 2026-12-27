package com.ahmedelbehiry.infinitylauncher;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** An open line to a service, over which both sides may speak at any time (a WebSocket). */
final class Pipe implements Closeable {
    private static final int MOST = 16 << 20;
    private final Socket line;
    private final InputStream in;
    private final OutputStream out;
    private final SecureRandom chance = new SecureRandom();
    /** Why the other side ended it. */
    int code = 1006;
    String why = "";

    Pipe(URI to, String header, String value) throws IOException {
        boolean safe = "wss".equals(to.getScheme());
        int port = to.getPort() > 0 ? to.getPort() : safe ? 443 : 80;
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(to.getHost(), port), 10000);
            s.setSoTimeout(15000);
            s.setTcpNoDelay(true);
            if (safe) {
                SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(s, to.getHost(), port, true);
                // A bare socket does not look whether the certificate is the one of this server.
                SSLParameters how = t.getSSLParameters();
                how.setEndpointIdentificationAlgorithm("HTTPS");
                t.setSSLParameters(how);
                t.startHandshake();
                s = t;
            }
            in = new BufferedInputStream(s.getInputStream(), 65536);
            out = s.getOutputStream();
            byte[] own = new byte[16];
            chance.nextBytes(own);
            String word = Base64.getEncoder().encodeToString(own);
            out.write(("GET " + to.getRawPath() + " HTTP/1.1\r\nHost: " + to.getHost() + (to.getPort() > 0 ? ":" + port : "") + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + word + "\r\nSec-WebSocket-Version: 13\r\n" + header + ": " + value + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.flush();
            String first = row();
            boolean right = false;
            for (String r = row(); !r.isEmpty(); r = row()) if (r.toLowerCase(java.util.Locale.ROOT).startsWith("sec-websocket-accept:")) right = r.substring(21).trim().equals(answer(word));
            if (!first.startsWith("HTTP/1.1 101") || !right) {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile(" (\\d{3})").matcher(first);
                throw new IOException("door " + (m.find() ? m.group(1) : ""));
            }
            s.setSoTimeout(0);
        } catch (IOException | RuntimeException broken) {
            try {
                s.close();
            } catch (IOException gone) {
                broken.addSuppressed(gone);
            }
            throw broken instanceof IOException ? (IOException) broken : new IOException(broken);
        }
        line = s;
    }

    static String answer(String word) throws IOException {
        try {
            return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((word + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)));
        } catch (GeneralSecurityException impossible) {
            throw new IOException(impossible);
        }
    }

    private String row() throws IOException {
        StringBuilder s = new StringBuilder();
        for (int b; (b = in.read()) != '\n'; ) {
            if (b < 0 || s.length() > 8192) throw new EOFException();
            if (b != '\r') s.append((char) b);
        }
        return s.toString();
    }

    void send(String text) throws IOException {
        frame(1, text.getBytes(StandardCharsets.UTF_8));
    }

    private synchronized void frame(int kind, byte[] what) throws IOException {
        int n = what.length, head = n < 126 ? 2 : n < 65536 ? 4 : 10;
        byte[] all = new byte[head + 4 + n], mask = new byte[4];
        all[0] = (byte) (0x80 | kind);
        all[1] = (byte) (0x80 | (n < 126 ? n : n < 65536 ? 126 : 127));
        for (int i = head - 1, left = n; i > 1; i--, left >>>= 8) all[i] = (byte) left;
        chance.nextBytes(mask);
        System.arraycopy(mask, 0, all, head, 4);
        for (int i = 0; i < n; i++) all[head + 4 + i] = (byte) (what[i] ^ mask[i & 3]);
        out.write(all);
        out.flush();
    }

    private int one() throws IOException {
        int b = in.read();
        if (b < 0) throw new EOFException();
        return b;
    }

    /** The next message, or nothing when the other side has ended it. */
    String read() throws IOException {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        while (true) {
            int a = one(), b = one(), kind = a & 15;
            long n = b & 127;
            if (n > 125) {
                int more = n == 126 ? 2 : 8;
                n = 0;
                for (int i = 0; i < more; i++) n = n << 8 | one();
            }
            if (n < 0 || n + all.size() > MOST) throw new IOException("long");
            byte[] mask = new byte[4], part = new byte[(int) n];
            if ((b & 128) != 0) for (int i = 0; i < 4; i++) mask[i] = (byte) one();
            for (int at = 0, got; at < part.length; at += got) if ((got = in.read(part, at, part.length - at)) < 0) throw new EOFException();
            if ((b & 128) != 0) for (int i = 0; i < part.length; i++) part[i] ^= mask[i & 3];
            if (kind == 8) {
                if (part.length > 1) {
                    code = (part[0] & 255) << 8 | part[1] & 255;
                    why = new String(part, 2, part.length - 2, StandardCharsets.UTF_8);
                }
                return null;
            }
            if (kind == 9) frame(10, part);
            if (kind > 2) continue;
            all.write(part, 0, part.length);
            if ((a & 128) != 0) return new String(all.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    @Override
    public void close() {
        try {
            line.close();
        } catch (IOException gone) {
            code = 1000;
        }
    }
}
