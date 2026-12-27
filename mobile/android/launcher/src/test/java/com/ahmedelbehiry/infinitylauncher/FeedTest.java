package com.ahmedelbehiry.infinitylauncher;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertThrows;

import com.ahmedelbehiry.renew.Feed;

import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.util.Base64;

public final class FeedTest {
    private static final long DAY = 86400000L;

    private static KeyPair pair() throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        return g.generateKeyPair();
    }

    private static String letter(String body, KeyPair by) throws GeneralSecurityException, JSONException {
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(by.getPrivate());
        s.update(body.getBytes(StandardCharsets.UTF_8));
        return new JSONObject().put("body", body).put("sign", Base64.getEncoder().encodeToString(s.sign())).toString();
    }

    private static String body(String file) throws JSONException {
        return new JSONObject().put("apps", new JSONObject().put("home", new JSONObject().put("code", 90).put("version", "4.2.0").put("file", file).put("size", 5).put("mark", "a".repeat(64)).put("news", new JSONObject().put("ar", "جديد")))).toString();
    }

    @Test
    public void onlyTheMakerIsBelieved() throws Exception {
        KeyPair maker = pair(), stranger = pair();
        String body = body("Infinity_Home.apk");
        assertEquals(body, Feed.proved(letter(body, maker), maker.getPublic()));
        assertThrows(IOException.class, () -> Feed.proved(letter(body, stranger), maker.getPublic()));
        String changed = new JSONObject(letter(body, maker)).put("body", body.replace("90", "91")).toString();
        assertThrows(IOException.class, () -> Feed.proved(changed, maker.getPublic()));
        assertThrows(IOException.class, () -> Feed.proved("<html>", maker.getPublic()));
    }

    @Test
    public void everyAppReadsItsOwnPart() throws Exception {
        Feed f = Feed.of(body("Infinity_Home.apk"), "home");
        assertEquals("4.2.0 90 جديد", f.version + " " + f.code + " " + f.news.getString("ar"));
        assertNull(Feed.of(body("Infinity_Home.apk"), "phone"));
        for (String bad : new String[]{"../a.apk", "a.exe", "https://a.apk", ""}) assertThrows(IOException.class, () -> Feed.of(body(bad), "home"));
    }

    @Test
    public void theDaysAreCountedOnce() {
        assertEquals(10 * DAY, Feed.since(0, 10 * DAY));
        assertEquals(8 * DAY, Feed.since(8 * DAY, 10 * DAY));
        assertEquals(10 * DAY, Feed.since(12 * DAY, 10 * DAY));
        assertEquals(DAY, Feed.left(8 * DAY, 10 * DAY, Feed.ASKED));
        assertEquals(0, Feed.left(DAY, 10 * DAY, Feed.ASKED));
    }
}
