package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class PlayerTest {
    @Test
    public void theKindOfAnAddressIsItsEnd() {
        assertEquals("m3u8", Player.end("http://a.example:80/live/u/p/7.m3u8?token=1.ts"));
        assertEquals("ts", Player.end("http://a.example/live/u/p/7.ts"));
        assertEquals("", Player.end("http://a.example/u/p/7"));
    }
}
