package com.ahmedelbehiry.infinitystudio;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.nio.ByteBuffer;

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

    @Test
    public void dotsBecomeLightAndColoursTheRightWayUp() {
        int w = 4, h = 4;
        byte[] rgba = new byte[w * h * 4], light = new byte[w * h], blue = new byte[4], red = new byte[4];
        // The lower half is red and the upper half is white; the first row of the glass is the lowest.
        for (int k = 0; k < w * h; k++) {
            rgba[k * 4] = rgba[k * 4 + 3] = (byte) 255;
            if (k >= 8) rgba[k * 4 + 1] = rgba[k * 4 + 2] = (byte) 255;
        }
        Studio.yuv(rgba, w, h, light, blue, red);
        assertEquals(235, light[0] & 255);
        assertEquals(63, light[15] & 255);
        assertArrayEquals(new byte[]{(byte) 128, (byte) 128, 102, 102}, blue);
        assertArrayEquals(new byte[]{(byte) 128, (byte) 128, (byte) 240, (byte) 240}, red);
        ByteBuffer to = ByteBuffer.allocate(11);
        Studio.lay(new byte[]{1, 2, 3, 4}, 2, 2, to, 8, 2);
        assertArrayEquals(new byte[]{1, 0, 2, 0, 0, 0, 0, 0, 3, 0, 4}, to.array());
    }
}
