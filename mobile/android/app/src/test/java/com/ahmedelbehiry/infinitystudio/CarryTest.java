package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** What goes into the Downloads folder: its name, its kind, and pieces that become one film. */
public class CarryTest {
    @Rule
    public final TemporaryFolder folder = new TemporaryFolder();

    private void put(String name, byte[] what) throws IOException {
        Files.write(new File(folder.getRoot(), name).toPath(), what);
    }

    private void put(String name, String what) throws IOException {
        put(name, what.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] lock(String text, String key, byte[] iv) throws Exception {
        Cipher c = Cipher.getInstance("AES/CBC/PKCS5Padding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "AES"), new IvParameterSpec(iv));
        return c.doFinal(text.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] number(long n) {
        byte[] iv = new byte[16];
        for (int k = 0; k < 8; k++) iv[15 - k] = (byte) (n >> 8 * k);
        return iv;
    }

    @Test
    public void aNameThatEveryFolderTakes() {
        assertEquals("ليل المدينة S01E02.mkv", Carry.name("ليل المدينة S01E02", "mkv"));
        assertEquals("What If 1 2.mp4", Carry.name("../What/If? 1:2 .", "mp4"));
        assertEquals("Infinity Studio.ts", Carry.name(" ??? ", "ts"));
        String most = Carry.name("فيلم طويل ".repeat(60), "mp4");
        assertTrue(most, most.getBytes(StandardCharsets.UTF_8).length <= 190 && most.endsWith(".mp4"));
    }

    @Test
    public void theKindIsReadFromTheFile() {
        assertEquals("mp4", Carry.kind(new byte[]{0, 0, 0, 32, 'f', 't', 'y', 'p'}, 8));
        assertEquals("mkv", Carry.kind(new byte[]{0x1a, 0x45, (byte) 0xdf, (byte) 0xa3}, 4));
        byte[] ts = new byte[189];
        ts[0] = ts[188] = 0x47;
        assertEquals("ts", Carry.kind(ts, 189));
        ts[188] = 0;
        assertEquals("", Carry.kind(ts, 189));
        assertEquals("", Carry.kind(new byte[0], 0));
    }

    @Test
    public void lockedPiecesBecomeOneFilm() throws Exception {
        String key = "0123456789abcdef";
        put(Pieces.LIST, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nv.m3u8\n");
        put("vk0.key", key);
        put("v7.ts", lock("one,", key, number(7)));
        put("v8.ts", lock("two,", key, number(8)));
        put("v9.ts", lock("three,", key, new BigInteger("f0000000000000000000000000000001", 16).toByteArray().length == 17 ? java.util.Arrays.copyOfRange(new BigInteger("f0000000000000000000000000000001", 16).toByteArray(), 1, 17) : null));
        put("v10.ts", "four");
        put("v.m3u8", "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:7\n#EXT-X-KEY:METHOD=AES-128,URI=\"vk0.key\"\n#EXTINF:4,\nv7.ts\n#EXTINF:4,\nv8.ts\n#EXT-X-KEY:METHOD=AES-128,URI=\"vk0.key\",IV=0xf0000000000000000000000000000001\n#EXTINF:4,\nv9.ts\n#EXT-X-KEY:METHOD=NONE\n#EXTINF:4,\nv10.ts\n#EXT-X-ENDLIST\n");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertTrue(Pieces.join(folder.getRoot(), "v", out, n -> true));
        assertEquals("one,two,three,four", out.toString("UTF-8"));
        assertEquals("", Pieces.voice(folder.getRoot()));
        assertFalse(Pieces.boxed(folder.getRoot()));
        assertFalse(Pieces.join(folder.getRoot(), "v", new ByteArrayOutputStream(), n -> false));
    }

    @Test
    public void oneBeginningAndTheVoiceBesideIt() throws Exception {
        put(Pieces.LIST, "#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"x\",NAME=\"En\",URI=\"a0.m3u8\"\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"x\",NAME=\"Ar\",DEFAULT=YES,URI=\"a1.m3u8\"\n#EXT-X-STREAM-INF:BANDWIDTH=1,AUDIO=\"x\"\nv.m3u8\n");
        put("vm0.mp4", "head ");
        put("vm1.mp4", "other ");
        put("v0.m4s", "one ");
        put("v1.m4s", "two");
        put("a10.aac", "voice");
        put("a1.m3u8", "#EXTM3U\n#EXTINF:4,\na10.aac\n");
        put("v.m3u8", "#EXTM3U\n#EXT-X-MAP:URI=\"vm0.mp4\"\n#EXTINF:4,\nv0.m4s\n#EXT-X-MAP:URI=\"vm0.mp4\"\n#EXTINF:4,\nv1.m4s\n");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertTrue(Pieces.join(folder.getRoot(), "v", out, n -> true));
        assertArrayEquals("head one two".getBytes(StandardCharsets.UTF_8), out.toByteArray());
        assertEquals("a1", Pieces.voice(folder.getRoot()));
        assertTrue(Pieces.boxed(folder.getRoot()));
        assertEquals(12, Pieces.weight(folder.getRoot()));
        put("v.m3u8", "#EXTM3U\n#EXT-X-MAP:URI=\"vm0.mp4\"\n#EXTINF:4,\nv0.m4s\n#EXT-X-MAP:URI=\"vm1.mp4\"\n#EXTINF:4,\nv1.m4s\n");
        try {
            Pieces.join(folder.getRoot(), "v", new ByteArrayOutputStream(), n -> true);
            fail("two beginnings are two films");
        } catch (IOException kind) {
            assertEquals("kind", kind.getMessage());
        }
    }
}
