package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import java.io.File;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** A phone and a television meet, first in Java alone, then with the other half in Node. */
public class WireTest {
    private static final String PHONE = "0123456789ab", TV = "ba9876543210";
    private ServerSocket door;

    @Before
    public void open() throws IOException {
        door = new ServerSocket(0, 5, InetAddress.getByName("127.0.0.1"));
    }

    @After
    public void shut() throws IOException {
        door.close();
    }

    private CompletableFuture<Wire> tv(String code, byte[] key) {
        return CompletableFuture.supplyAsync(() -> {
            try {
                Wire w = new Wire(door.accept());
                try {
                    return w.answer(TV, "غرفة المعيشة", new Wire.House() {
                        @Override
                        public String code() {
                            return code;
                        }

                        @Override
                        public byte[] key(String phone) {
                            return PHONE.equals(phone) ? key : null;
                        }
                    }) ? w : null;
                } catch (IOException no) {
                    w.close();
                    return null;
                }
            } catch (IOException gone) {
                return null;
            }
        });
    }

    private Wire phone() throws IOException {
        return new Wire(new Socket("127.0.0.1", door.getLocalPort()));
    }

    private void refused(String code, byte[] key, String why) throws Exception {
        try (Wire p = phone()) {
            p.call(PHONE, "Pixel", key, code);
            fail("it was let in");
        } catch (Wire.No no) {
            assertEquals(why, no.getMessage());
        }
    }

    @Test
    public void theNumberMakesALongKey() throws Exception {
        CompletableFuture<Wire> other = tv("0731", null);
        Wire a = phone();
        a.call(PHONE, "Pixel", null, "0731");
        Wire b = other.get(9, TimeUnit.SECONDS);
        assertNotNull(b);
        assertArrayEquals(a.kept, b.kept);
        assertTrue(b.fresh);
        assertEquals("Pixel", b.name);
        assertEquals("غرفة المعيشة", a.name);
        String big = "ف".repeat(700000);
        CompletableFuture<Void> sent = CompletableFuture.runAsync(() -> {
            try {
                a.send(new JSONObject().put("op", "move").put("big", big));
                a.send(new JSONObject().put("op", "key").put("k", "up"));
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
        assertEquals(big, b.read().getString("big"));
        assertEquals("up", b.read().getString("k"));
        sent.get(5, TimeUnit.SECONDS);
        byte[] key = a.kept;
        a.close();
        b.close();
        other = tv(null, key);
        Wire c = phone();
        c.call(PHONE, "Pixel", key, null);
        Wire d = other.get(9, TimeUnit.SECONDS);
        assertFalse(d.fresh);
        d.send(new JSONObject().put("op", "state"));
        assertEquals("state", c.read().getString("op"));
        c.close();
        d.close();
    }

    @Test
    public void strangersStayOutside() throws Exception {
        for (String code : new String[]{"4001", "0000", "9999"}) {
            CompletableFuture<Wire> other = tv("4000", null);
            refused(code, null, "code");
            assertNull(other.get(9, TimeUnit.SECONDS));
        }
        tv(null, null);
        refused("4000", null, "shut");
        tv(null, null);
        refused(null, new byte[32], "gone");
        CompletableFuture<Wire> other = tv(null, new byte[32]);
        byte[] false_ = new byte[32];
        false_[3] = 1;
        try (Wire p = phone()) {
            p.call(PHONE, "Pixel", false_, null);
            fail("it was let in");
        } catch (IOException shut) {
            assertNull(other.get(9, TimeUnit.SECONDS));
        }
    }

    /** desktop/tv-link.mjs is the other half, so that both say the same. */
    @Test
    public void nodeSpeaksTheSame() throws Exception {
        File script = new File("../../../desktop/tv-link.mjs").getCanonicalFile();
        assertTrue(script.exists());
        String run = "import {call} from '" + script.toURI() + "';const a=await call({host:'127.0.0.1',port:" + door.getLocalPort() + ",id:'" + PHONE + "',name:'عقدة',code:'5210'});a.send({op:'x',v:7});const m=await a.read();a.send({op:'y',v:m.v+1});setTimeout(()=>a.close(),500);";
        CompletableFuture<Wire> other = tv("5210", null);
        Process node = new ProcessBuilder("node", "--input-type=module", "-e", run).inheritIO().start();
        Wire w = other.get(15, TimeUnit.SECONDS);
        assertNotNull(w);
        assertEquals("عقدة", w.name);
        assertEquals(7, w.read().getInt("v"));
        w.send(new JSONObject().put("op", "z").put("v", 40));
        assertEquals(41, w.read().getInt("v"));
        w.close();
        assertTrue(node.waitFor(9, TimeUnit.SECONDS));
    }

    @Test
    public void aSubscriptionIsKnownByItsMark() throws Exception {
        JSONObject a = new JSONObject().put("kind", "xtream").put("url", "http://tv.example:8080").put("user", "one").put("pass", "x");
        String mark = Accounts.mark(a);
        assertTrue(mark.matches("[0-9a-f]{16}"));
        assertEquals(mark, Accounts.mark(new JSONObject(a.toString()).put("pass", "y").put("name", "z")));
        assertFalse(mark.equals(Accounts.mark(new JSONObject(a.toString()).put("user", "two"))));
    }
}
