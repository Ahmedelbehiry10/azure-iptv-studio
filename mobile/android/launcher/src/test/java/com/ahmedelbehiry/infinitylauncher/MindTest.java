package com.ahmedelbehiry.infinitylauncher;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.ahmedelbehiry.voice.Throat;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public final class MindTest {
    @Test
    public void theNewestFittingModelIsTaken() {
        List<String> all = List.of("gemini-2.5-flash", "gemini-3-flash", "gemini-3-flash-lite", "gemini-3-pro", "gemini-3-flash-image", "gemini-live-3", "gemini-live-2.5", "gemini-live-3-translate", "gemini-2.5-flash-native-audio");
        assertEquals("gemini-live-3", Brain.speaker(all));
        assertEquals("gemini-2.5-flash-native-audio", Brain.speaker(List.of("gemini-2.5-flash-native-audio", "gemini-3-flash")));
        assertEquals(List.of("gemini-3-flash", "gemini-3-flash-lite"), Brain.writers(all));
    }

    @Test
    public void aRefusalIsUnderstood() {
        assertEquals("denied", Brain.reason(400, "API key not valid."));
        assertEquals("limit", Brain.reason(429, "RESOURCE_EXHAUSTED: check your plan and billing"));
        assertEquals("credit", Brain.reason(1011, "Your prepaid credits are depleted"));
        assertEquals("service", Brain.reason(503, "overloaded"));
    }

    @Test
    public void theLineIsOpenedAsTheRuleSays() throws Exception {
        assertEquals("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=", Pipe.answer("dGhlIHNhbXBsZSBub25jZQ=="));
    }

    @Test
    public void everyDeedIsToldOnce() throws Exception {
        JSONArray all = Hands.tools().getJSONObject(0).getJSONArray("functionDeclarations");
        Set<String> names = new HashSet<>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject f = all.getJSONObject(i);
            assertTrue(f.getString("name"), names.add(f.getString("name")));
            JSONObject p = f.optJSONObject("parameters");
            JSONArray must = p == null ? new JSONArray() : p.getJSONArray("required");
            for (int k = 0; k < must.length(); k++) assertTrue(p.getJSONObject("properties").has(must.getString(k)));
        }
        assertTrue(names.containsAll(List.of("app", "watch", "reminder", "note", "weather", "search_web")));
        assertTrue(Hands.rules(true, new JSONArray().put(new JSONObject().put("text", "Likes tea")), 2026).contains("Likes tea"));
    }

    @Test
    public void aReminderComesBackOnTheRightDay() {
        Calendar c = Calendar.getInstance();
        c.set(2026, Calendar.JANUARY, 5, 19, 30, 0);
        long at = c.getTimeInMillis();
        assertEquals(0, Diary.next(at, "once", at));
        c.add(Calendar.DAY_OF_YEAR, 1);
        assertEquals(c.getTimeInMillis(), Diary.next(at, "day", at));
        c.add(Calendar.DAY_OF_YEAR, 6);
        assertEquals(c.getTimeInMillis(), Diary.next(at, "week", at));
        assertEquals(at + 600000, Hands.when(10, "", at));
        c.setTimeInMillis(Hands.when(0, "2026-01-05T19:30", at));
        assertEquals(19, c.get(Calendar.HOUR_OF_DAY));
        assertEquals(0, Hands.when(0, "tonight", at));
    }

    @Test
    public void theWavesFollowTheStrength() {
        assertEquals(3, Signal.waves(-50));
        assertEquals(2, Signal.waves(-70));
        assertEquals(1, Signal.waves(-85));
        assertEquals(3, Signal.waves(Integer.MIN_VALUE));
        assertEquals("rain", Hands.kind(61));
        assertEquals("storm", Hands.kind(95));
    }

    @Test
    public void aWomanAndAManAreToldApart() {
        assertEquals(210, Throat.height(hum(210), 22050), 8);
        assertEquals(115, Throat.height(hum(115), 22050), 6);
        assertFalse(Throat.height(new byte[44100], 22050) > 0);
    }

    private static byte[] hum(int hertz) {
        byte[] b = new byte[44100];
        for (int i = 0; i < b.length / 2; i++) {
            double t = 2 * Math.PI * hertz * i / 22050;
            int v = (int) (7000 * Math.sin(t) + 3000 * Math.sin(2 * t) + 1500 * Math.sin(3 * t));
            b[2 * i] = (byte) v;
            b[2 * i + 1] = (byte) (v >> 8);
        }
        return b;
    }
}
