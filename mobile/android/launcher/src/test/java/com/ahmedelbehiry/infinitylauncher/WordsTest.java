package com.ahmedelbehiry.infinitylauncher;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;

import org.junit.Test;

public final class WordsTest {
    @Test
    public void everyLanguageHasTheWords() {
        for (String tongue : new String[]{"ar", "en", "fr", "it", "es"}) for (String key : new String[]{"go", "panel", "sleep", "away", "first-ask", "hand-need", "key-how", "fail-offline", "sky-rain", "pray-Asr", "who-3", "blue-wake", "renew-no"}) assertFalse(Words.of(key, tongue).isEmpty());
        assertEquals("45 minutes", Words.of("minutes", "en", 45));
        assertEquals("Films", Words.of("movies", "xx").isEmpty() ? "" : Words.of("movies", "en"));
    }
}
