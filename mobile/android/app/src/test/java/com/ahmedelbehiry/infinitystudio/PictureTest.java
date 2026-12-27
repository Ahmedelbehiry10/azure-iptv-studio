package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Small copies of pictures are asked for in their large form, and every other address stays as it is. */
public class PictureTest {
    @Test
    public void larger() {
        String at = "https://image.tmdb.org/t/p/";
        assertEquals(at + "w500/aB1.jpg", Library.large(at + "w185/aB1.jpg", 480));
        assertEquals(at + "w1280/aB1.jpg", Library.large(at + "w600_and_h900_bestv2/aB1.jpg", 960));
        assertEquals(at + "w780/aB1.jpg", Library.large(at + "w780/aB1.jpg", 480));
        assertEquals(at + "original/aB1.jpg", Library.large(at + "original/aB1.jpg", 480));
        String film = "https://m.media-amazon.com/images/M/MV5BAbc@._V1_";
        assertEquals(film + "SX480.jpg", Library.large(film + "SX300.jpg", 480));
        assertEquals(film + "SX480.jpg", Library.large(film + "UX182_CR0,0,182,268_AL_.jpg", 480));
        assertEquals("http://seller.example/w185/a.jpg", Library.large("http://seller.example/w185/a.jpg", 480));
    }
}
