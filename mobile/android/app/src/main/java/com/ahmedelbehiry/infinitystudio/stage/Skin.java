package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.fonts.Font;
import android.graphics.fonts.FontFamily;
import android.graphics.fonts.FontStyle;
import android.os.Build;

import org.json.JSONObject;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** What the television wears: one of the eight colours of the app, for the night or for the day. And its letters. */
final class Skin {
    private static final Map<Integer, Typeface> LETTERS = new ConcurrentHashMap<>();
    static final Skin NIGHT = new Skin(false, new JSONObject()), DAY = new Skin(true, new JSONObject());
    final boolean day;
    final int bg, ink, soft, gold, card, top, card2, line, on, lit, lit2, fill, two, ring, hot, glow, glow2;

    /** The page tells the colours that are worn (tones.js). What it does not tell is black, or white, with gold. */
    Skin(boolean day, JSONObject j) {
        this.day = day;
        bg = one(j, "bg", day ? 0xfff7f5f0 : 0xff0c0c0e);
        ink = one(j, "ink", day ? 0xff1a1712 : 0xfff6f4f0);
        soft = one(j, "soft", day ? 0xff645d50 : 0xffcecbc4);
        gold = one(j, "gold", day ? 0xff805606 : 0xffe8c47c);
        card = one(j, "card", day ? 0xffffffff : 0xff18181c);
        top = one(j, "top", day ? 0xffffffff : 0xff3a332f);
        card2 = one(j, "card2", day ? 0xffefebe1 : 0xff29292e);
        line = one(j, "line", day ? 0x3a805606 : 0x30e8c47c);
        on = one(j, "on", day ? 0xffffffff : 0xff1c1408);
        lit = one(j, "lit", day ? 0xff8c6b2c : 0xfff0d9ab);
        lit2 = one(j, "lit2", day ? 0xff725112 : 0xffd1b070);
        fill = one(j, "fill", day ? 0xff7f5a14 : 0xffe8c47c);
        two = one(j, "two", day ? 0xffe3b85c : 0xffa8792a);
        ring = one(j, "ring", gold);
        hot = one(j, "hot", day ? 0xffb3001b : 0xffff7a7a);
        glow = one(j, "glow", day ? 0xffead094 : 0xff57401b);
        glow2 = one(j, "glow2", day ? 0xffffffff : 0xff41311a);
    }

    private static int one(JSONObject j, String name, int or) {
        try {
            return j.has(name) ? Color.parseColor(j.optString(name)) : or;
        } catch (IllegalArgumentException unknown) {
            return or;
        }
    }

    boolean plain() {
        return glow == bg && glow2 == bg;
    }

    /** What lies under every page: the ground, with the light of the look in two of its corners. It is painted once, small, and stands still. */
    Bitmap floor(int w, int h, boolean rtl) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(bg);
        Paint p = new Paint(Paint.DITHER_FLAG);
        spot(c, p, rtl ? w : 0, h * 1.12f, w * 0.56f, glow);
        spot(c, p, rtl ? w * 0.06f : w * 0.94f, -h * 0.2f, w * 0.62f, glow2);
        b.setHasAlpha(false);
        return b;
    }

    private static void spot(Canvas c, Paint p, float x, float y, float r, int colour) {
        int bare = colour & 0xffffff;
        p.setShader(new RadialGradient(x, y, r, new int[]{colour, bare | 0x8c000000, bare | 0x30000000, bare}, new float[]{0, 0.36f, 0.7f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, c.getWidth(), c.getHeight(), p);
    }

    /** A colour by its name in the drawings, or as it is written: #rrggbb, or #aarrggbb. */
    int colour(String name) {
        if (name == null || name.isEmpty()) return 0;
        switch (name) {
            case "bg":
                return bg;
            case "ink":
                return ink;
            case "soft":
                return soft;
            case "gold":
                return gold;
            case "card":
                return card;
            case "card2":
                return card2;
            case "line":
                return line;
            case "on":
                return on;
            case "lit":
                return lit;
            case "lit2":
                return lit2;
            case "fill":
                return fill;
            case "two":
                return two;
            case "ring":
                return ring;
            case "hot":
                return hot;
            case "red":
                return 0xffc8102e;
            case "green":
                return 0xff1f7a46;
            case "white":
                return 0xffffffff;
            default:
                try {
                    return Color.parseColor(name);
                } catch (IllegalArgumentException unknown) {
                    return 0;
                }
        }
    }

    /** The light of the thing that is chosen. */
    Shader light(float w, float h) {
        return new LinearGradient(w * 0.42f, 0, w * 0.58f, h, lit, lit2, Shader.TileMode.CLAMP);
    }

    /** The letters of the app, with the ones of the television behind them. */
    static Typeface letters(Context app, int weight) {
        Typeface had = LETTERS.get(weight);
        if (had != null) return had;
        Typeface made = null;
        if (Build.VERSION.SDK_INT >= 29) try {
            Typeface.CustomFallbackBuilder all = null;
            for (String f : new String[]{"alexandria-ar.ttf", "alexandria.ttf"}) {
                FontFamily one = new FontFamily.Builder(new Font.Builder(app.getAssets(), f).setFontVariationSettings("'wght' " + weight).setWeight(weight).build()).build();
                if (all == null) all = new Typeface.CustomFallbackBuilder(one);
                else all.addCustomFallback(one);
            }
            made = all.setSystemFallback("sans-serif").setStyle(new FontStyle(weight, FontStyle.FONT_SLANT_UPRIGHT)).build();
        } catch (IOException | RuntimeException none) {
            // A build on a computer without them.
        }
        if (made == null) made = Typeface.create(weight >= 700 ? "sans-serif" : weight > 500 ? "sans-serif-medium" : "sans-serif", weight >= 700 ? Typeface.BOLD : Typeface.NORMAL);
        LETTERS.put(weight, made);
        return made;
    }
}
