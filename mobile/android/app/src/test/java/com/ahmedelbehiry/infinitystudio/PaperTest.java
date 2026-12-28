package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class PaperTest {
    @Test
    public void thePictureThatTravelsIsMadeOfWholeSquares() {
        assertArrayEquals(new int[]{848, 480}, Studio.paper(854 / 480f, 480));
        assertArrayEquals(new int[]{1280, 720}, Studio.paper(16 / 9f, 2160));
        for (float shape : new float[]{.5625f, 1.25f, 4 / 3f, 16 / 9f, 1.85f, 2.39f})
            for (int height : new int[]{144, 240, 360, 480, 534, 576, 720, 800, 1080}) {
                int[] cut = Studio.paper(shape, height);
                assertEquals(0, cut[0] % 16 + cut[1] % 16);
                assertTrue(cut[0] <= 1280 && cut[1] <= 720);
                assertEquals(1, cut[0] / (float) cut[1] / shape, .03);
            }
    }
}
