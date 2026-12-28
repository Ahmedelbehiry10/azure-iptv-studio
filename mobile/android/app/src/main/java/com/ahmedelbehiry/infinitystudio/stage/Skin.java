package com.ahmedelbehiry.infinitystudio.stage;

import android.content.Context;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.fonts.Font;
import android.graphics.fonts.FontFamily;
import android.graphics.fonts.FontStyle;
import android.os.Build;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** The two looks of the television: black with gold for the night, white with gold for the day. And its letters. */
final class Skin {
    private static final Map<Integer, Typeface> LETTERS = new ConcurrentHashMap<>();
    static final Skin NIGHT = new Skin(false, 0xff000000, 0xffffffff, 0xffdcd5c9, 0xffe6c07a, 0xff141311, 0xff1e1c19, 0x00ffffff, 0xff171005, 0xfff3d89c, 0xffd9a94f, 0xffe6c07a, 0xffff6b6b);
    static final Skin DAY = new Skin(true, 0xfffbfaf7, 0xff000000, 0xff2f2a22, 0xff6b4500, 0xffffffff, 0xffefe9dc, 0x1f12100c, 0xfff8e6bf, 0xff2b241a, 0xff1a1611, 0xff1d1914, 0xffb3001b);
    final boolean day;
    final int bg, ink, soft, gold, card, card2, line, on, lit, lit2, ring, hot;

    private Skin(boolean day, int bg, int ink, int soft, int gold, int card, int card2, int line, int on, int lit, int lit2, int ring, int hot) {
        this.day = day;
        this.bg = bg;
        this.ink = ink;
        this.soft = soft;
        this.gold = gold;
        this.card = card;
        this.card2 = card2;
        this.line = line;
        this.on = on;
        this.lit = lit;
        this.lit2 = lit2;
        this.ring = ring;
        this.hot = hot;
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
        return new LinearGradient(0, h * 0.2f, w, h * 0.8f, lit, lit2, Shader.TileMode.CLAMP);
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
