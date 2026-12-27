package com.ahmedelbehiry.infinitystudio;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The line between a phone and a television of the same home. desktop/tv-link.mjs speaks the same.
 * The first meeting: both make a key for this meeting only, and prove bit by bit that they know the number on the television, as Bluetooth does.
 * Whoever listens learns nothing of the number, and whoever guesses has one try for each number. What comes out is a long key that both keep.
 * Every later line is locked with keys made from the long key and from two fresh numbers.
 */
final class Wire implements Closeable {
    static final int PORT = 47111, ROUNDS = 14, MOST = 8 << 20;
    private static final int FIRST = 4096;
    private static final SecureRandom LUCK = new SecureRandom();

    /** Why the two did not meet, in one word that the page knows. */
    static final class No extends IOException {
        No(String why) {
            super(why);
        }
    }

    /** What the television knows of its phones. */
    interface House {
        /** The number on the screen, or null while it shows none. It is used up by asking. */
        String code();

        /** The long key of this phone, or null. */
        byte[] key(String phone);
    }

    /** The other side, as it told of itself behind the lock, and the long key that they share now. */
    String id = "", name = "";
    byte[] kept;
    boolean fresh;
    private final Socket socket;
    private final DataInputStream in;
    private final DataOutputStream out;
    private SecretKeySpec mine, theirs;
    private long sent, got;

    Wire(Socket socket) throws IOException {
        this.socket = socket;
        socket.setTcpNoDelay(true);
        socket.setSoTimeout(9000);
        in = new DataInputStream(new java.io.BufferedInputStream(socket.getInputStream(), 32768));
        out = new DataOutputStream(new java.io.BufferedOutputStream(socket.getOutputStream(), 32768));
    }

    String host() {
        return socket.getInetAddress().getHostAddress();
    }

    void patience(int ms) throws IOException {
        socket.setSoTimeout(ms);
    }

    @Override
    public void close() {
        try {
            socket.close();
        } catch (IOException ignored) {
            // It is shut either way.
        }
    }

    /* ---- the pieces ---- */

    static byte[] luck(int n) {
        byte[] b = new byte[n];
        LUCK.nextBytes(b);
        return b;
    }

    private static String text(byte[] b) {
        return Base64.getEncoder().encodeToString(b);
    }

    private static byte[] bytes(JSONObject from, String key, int least, int most) throws IOException {
        try {
            byte[] b = Base64.getDecoder().decode(from.getString(key));
            if (b.length < least || b.length > most) throw new No("line");
            return b;
        } catch (JSONException | IllegalArgumentException bad) {
            throw new No("line");
        }
    }

    static byte[] join(byte[]... parts) {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        for (byte[] p : parts) all.write(p, 0, p.length);
        return all.toByteArray();
    }

    private static byte[] mac(byte[] key, byte[] of) throws GeneralSecurityException {
        Mac m = Mac.getInstance("HmacSHA256");
        m.init(new SecretKeySpec(key, "HmacSHA256"));
        return m.doFinal(of);
    }

    /** HKDF with SHA-256, one block of it. */
    static byte[] stretch(byte[] salt, byte[] from, byte[] what) throws GeneralSecurityException {
        return mac(mac(salt, from), join(what, new byte[]{1}));
    }

    private static byte[] word(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }

    /** The answer to one bit of the number. It hides the bit until the fresh number behind it is shown. */
    private static byte[] veil(byte[] fresh, byte[] mine, byte[] theirs, int bit, int round) throws GeneralSecurityException {
        return mac(fresh, join(mine, theirs, new byte[]{(byte) bit, (byte) round}));
    }

    /* ---- letters ---- */

    private void put(byte[] b) throws IOException {
        out.writeInt(b.length);
        out.write(b);
        out.flush();
    }

    private byte[] take(int most) throws IOException {
        int n = in.readInt();
        if (n < 1 || n > most) throw new No("line");
        byte[] b = new byte[n];
        in.readFully(b);
        return b;
    }

    private void open(JSONObject x) throws IOException {
        put(word(x.toString()));
    }

    private JSONObject open() throws IOException {
        try {
            JSONObject x = new JSONObject(new String(take(FIRST), StandardCharsets.UTF_8));
            String why = x.optString("error");
            if (!why.isEmpty()) throw new No(why.matches("code|busy|shut|gone") ? why : "line");
            return x;
        } catch (JSONException bad) {
            throw new No("line");
        }
    }

    private static GCMParameterSpec count(long n) {
        return new GCMParameterSpec(128, ByteBuffer.allocate(12).putInt(0).putLong(n).array());
    }

    /** One letter behind the lock. The count is its number, so that none can be left out, sent twice or turned round. */
    synchronized void send(JSONObject x) throws IOException {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, mine, count(sent++));
            byte[] b = c.doFinal(word(x.toString()));
            if (b.length > MOST) throw new No("big");
            put(b);
        } catch (GeneralSecurityException broken) {
            throw new IOException(broken);
        }
    }

    JSONObject read() throws IOException {
        byte[] b = take(MOST);
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, theirs, count(got++));
            return new JSONObject(new String(c.doFinal(b), StandardCharsets.UTF_8));
        } catch (GeneralSecurityException | JSONException broken) {
            throw new No("line");
        }
    }

    private void lock(byte[] a, byte[] b, boolean phone) throws GeneralSecurityException {
        SecretKeySpec up = new SecretKeySpec(stretch(join(a, b), kept, word("up")), "AES"), down = new SecretKeySpec(stretch(join(a, b), kept, word("down")), "AES");
        mine = phone ? up : down;
        theirs = phone ? down : up;
    }

    private static KeyPair pair() throws GeneralSecurityException {
        KeyPairGenerator maker = KeyPairGenerator.getInstance("EC");
        maker.initialize(new ECGenParameterSpec("secp256r1"));
        return maker.generateKeyPair();
    }

    private static byte[] agree(KeyPair own, byte[] other) throws GeneralSecurityException, IOException {
        ECPublicKey key = (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(other));
        java.security.spec.EllipticCurve curve = ((ECPublicKey) own.getPublic()).getParams().getCurve();
        java.math.BigInteger p = ((java.security.spec.ECFieldFp) curve.getField()).getP(), x = key.getW().getAffineX(), y = key.getW().getAffineY();
        // A point that is not on the curve would tell of the own key.
        if (!key.getParams().getCurve().equals(curve) || x.signum() < 0 || x.compareTo(p) >= 0 || y.signum() < 0 || y.compareTo(p) >= 0 || !y.multiply(y).mod(p).equals(x.multiply(x).add(curve.getA()).multiply(x).add(curve.getB()).mod(p))) throw new No("line");
        KeyAgreement both = KeyAgreement.getInstance("ECDH");
        both.init(own.getPrivate());
        both.doPhase(key, true);
        return both.generateSecret();
    }

    private void greet(String id, String name) throws IOException {
        try {
            send(new JSONObject().put("op", "hi").put("id", id).put("name", name));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void meet() throws IOException {
        JSONObject x = read();
        id = x.optString("id");
        name = x.optString("name").trim();
        if (!"hi".equals(x.optString("op")) || !id.matches("[0-9a-f]{12}")) throw new No("line");
        name = name.substring(0, Math.min(60, name.length()));
    }

    /* ---- the phone ---- */

    /** Only asks who is there. */
    void look(String id) throws IOException {
        try {
            open(new JSONObject().put("v", 1).put("want", "look").put("id", id));
            JSONObject x = open();
            this.id = x.optString("id");
            name = x.optString("name");
            if (!this.id.matches("[0-9a-f]{12}")) throw new No("line");
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** With the long key it is a known television. Without one, the number of its screen makes one. */
    void call(String id, String name, byte[] key, String code) throws IOException {
        try {
            byte[] n = luck(16), m;
            JSONObject first = new JSONObject().put("v", 1).put("want", key == null ? "pair" : "open").put("id", id).put("n", text(n));
            if (key != null) {
                open(first);
                m = bytes(open(), "n", 16, 16);
                kept = key;
            } else {
                KeyPair own = pair();
                byte[] a = own.getPublic().getEncoded();
                open(first.put("pk", text(a)));
                JSONObject x = open();
                byte[] b = bytes(x, "pk", 60, 200);
                m = bytes(x, "n", 16, 16);
                int number = Integer.parseInt(code);
                for (int i = 0; i < ROUNDS; i++) {
                    byte[] fresh = luck(16);
                    int bit = number >> i & 1;
                    open(new JSONObject().put("c", text(veil(fresh, a, b, bit, i))));
                    byte[] said = bytes(open(), "c", 32, 32);
                    open(new JSONObject().put("n", text(fresh)));
                    if (!MessageDigest.isEqual(said, veil(bytes(open(), "n", 16, 16), b, a, bit, i))) throw new No("code");
                }
                kept = stretch(word("infinity tv 1"), agree(own, b), join(a, b));
                fresh = true;
            }
            lock(n, m, true);
            greet(id, name);
            meet();
        } catch (GeneralSecurityException | JSONException | NumberFormatException broken) {
            throw new No("line");
        }
    }

    /* ---- the television ---- */

    /** False when somebody only asked who is here. */
    boolean answer(String id, String name, House house) throws IOException {
        try {
            JSONObject x = open();
            String want = x.optString("want"), who = x.optString("id");
            if (x.optInt("v") != 1 || !who.matches("[0-9a-f]{12}")) throw new No("line");
            if ("look".equals(want)) {
                open(new JSONObject().put("id", id).put("name", name));
                return false;
            }
            byte[] n = bytes(x, "n", 16, 16), m = luck(16);
            if ("open".equals(want)) {
                kept = house.key(who);
                if (kept == null) throw refuse("gone");
                open(new JSONObject().put("n", text(m)));
            } else if ("pair".equals(want)) {
                byte[] a = bytes(x, "pk", 60, 200);
                String code = house.code();
                if (code == null) throw refuse("shut");
                KeyPair own = pair();
                byte[] b = own.getPublic().getEncoded();
                open(new JSONObject().put("pk", text(b)).put("n", text(m)));
                int number = Integer.parseInt(code);
                for (int i = 0; i < ROUNDS; i++) {
                    byte[] fresh = luck(16);
                    int bit = number >> i & 1;
                    byte[] said = bytes(open(), "c", 32, 32);
                    open(new JSONObject().put("c", text(veil(fresh, b, a, bit, i))));
                    if (!MessageDigest.isEqual(said, veil(bytes(open(), "n", 16, 16), a, b, bit, i))) throw refuse("code");
                    open(new JSONObject().put("n", text(fresh)));
                }
                kept = stretch(word("infinity tv 1"), agree(own, a), join(a, b));
                fresh = true;
            } else throw new No("line");
            lock(n, m, false);
            meet();
            if (!this.id.equals(who)) throw new No("line");
            greet(id, name);
            return true;
        } catch (GeneralSecurityException | JSONException | NumberFormatException broken) {
            throw new No("line");
        }
    }

    private No refuse(String why) throws IOException {
        try {
            open(new JSONObject().put("error", why));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        return new No(why);
    }
}
