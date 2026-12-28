package com.ahmedelbehiry.infinitylauncher;

import android.graphics.Color;

import java.util.Map;

/** The looks of this screen: a night and a day, each in the eight colours of the app (tones.css), and the older ones of the app. */
final class Look {
    static final String[] TONES = {"gold", "coral", "mint", "sky", "ruby", "pistachio", "turquoise", "violet"};
    final String name, room;
    String tone = "gold";
    /** The second light, the upper edge of a card, and the two ends of what is lit. */
    int two, top, lit, lit2;
    final int night, field, text, soft, accent, fill, on, round, gold;

    private Look(String name, String room, String night, String field, String text, String soft, String accent, String fill, String on, int round, String gold) {
        this.name = name;
        this.room = room;
        this.night = Color.parseColor(night);
        this.field = Color.parseColor(field);
        this.text = Color.parseColor(text);
        this.soft = Color.parseColor(soft);
        this.accent = Color.parseColor(accent);
        this.fill = Color.parseColor(fill);
        this.on = Color.parseColor(on);
        this.round = round;
        this.gold = Color.parseColor(gold);
        two = this.gold;
        top = this.field;
        lit = lit2 = this.fill;
    }

    private static Look tone(String name, String tone, String night, String field, String lift, String text, String soft, String accent, String fill, String on, String two) {
        int bg = Color.parseColor(night), second = Color.parseColor(two), key = Color.parseColor(fill), ink = Color.parseColor(text);
        boolean pale = name.equals("light");
        Look l = new Look(name, pale ? "gallery-rest" : "cinema-live", night, pale ? field : hex(mix(Color.parseColor(field), bg, 0.12f)), text, pale ? soft : hex(mix(Color.parseColor(soft), ink, 0.35f)), accent, fill, on, 22, accent);
        l.tone = tone;
        l.two = second;
        l.top = pale ? l.field : mix(Color.parseColor(lift), second, 0.13f);
        // White words on the key ask for a colour that is not made much lighter.
        l.lit = mix(key, 0xffffffff, Color.luminance(l.on) > 0.5f ? 0.02f : 0.36f);
        l.lit2 = mix(key, 0xff000000, 0.1f);
        return l;
    }

    private static final int[] SIZES = {20, 23, 26, 30, 34, 40, 48, 64};

    /** The same eight sizes of words as in Infinity Studio (stage.js): whatever is asked for becomes the nearest of them. */
    static float size(float s) {
        int best = SIZES[0];
        for (int one : SIZES) if (Math.abs(one - s) < Math.abs(best - s)) best = one;
        return best;
    }

    String key() {
        return name + tone;
    }

    /** What lies under a page: the ground, with the light of the look in two of its corners. It is painted once, small, and stands still. `tall` is the height of the page in the drawing. */
    android.graphics.Bitmap floor(boolean rtl, int tall) {
        int w = 640, h = tall / 3;
        android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888);
        android.graphics.Canvas c = new android.graphics.Canvas(b);
        c.drawColor(night);
        android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.DITHER_FLAG);
        boolean pale = pale();
        spot(c, p, rtl ? w : 0, 403, w * 0.56f, mix(two, night, pale ? 0.38f : 0.52f));
        spot(c, p, rtl ? w * 0.06f : w * 0.94f, -72, w * 0.62f, pale ? 0xffffffff : mix(two, night, 0.66f));
        if (h > 400) spot(c, p, rtl ? 0 : w, h, w * 0.5f, mix(two, night, pale ? 0.5f : 0.66f));
        b.setHasAlpha(false);
        return b;
    }

    private static void spot(android.graphics.Canvas c, android.graphics.Paint p, float x, float y, float r, int colour) {
        int bare = colour & 0xffffff;
        p.setShader(new android.graphics.RadialGradient(x, y, r, new int[]{colour, bare | 0x8c000000, bare | 0x30000000, bare}, new float[]{0, 0.36f, 0.7f, 1}, android.graphics.Shader.TileMode.CLAMP));
        c.drawRect(0, 0, c.getWidth(), c.getHeight(), p);
    }

    android.graphics.drawable.Drawable ground(android.content.res.Resources of, boolean rtl, int tall) {
        android.graphics.drawable.BitmapDrawable d = new android.graphics.drawable.BitmapDrawable(of, floor(rtl, tall));
        d.setFilterBitmap(true);
        d.setGravity(android.view.Gravity.FILL);
        return d;
    }

    static int mix(int a, int b, float much) {
        return Color.rgb(Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * much), Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * much), Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * much));
    }

    private static String hex(int c) {
        return String.format("#%06x", c & 0xffffff);
    }

    /** The same look with words that stand out more. */
    Look sharp() {
        Look l = new Look(name, room, hex(mix(night, pale() ? 0xffffffff : 0xff000000, 0.4f)), hex(field), hex(mix(text, pale() ? 0xff000000 : 0xffffffff, 0.7f)), hex(mix(soft, text, 0.75f)), hex(accent), hex(fill), hex(on), round, hex(gold));
        l.tone = tone;
        l.two = two;
        l.top = top;
        l.lit = lit;
        l.lit2 = lit2;
        return l;
    }

    /** The thin line round a card. */
    int line() {
        return accent & 0xffffff | (pale() ? 0x3a000000 : 0x30000000);
    }

    boolean pale() {
        return Color.luminance(night) > 0.5f;
    }

    private static final Map<String, Look> ALL = Map.of(
            "cinema", new Look("cinema", "cinema-live", "#0b0806", "#1f1812", "#fbf4e8", "#d6cab8", "#e9bd74", "#f0cf95", "#24160a", 14, "#f0cf95"),
            "stark", new Look("stark", "stark-live", "#020406", "#0b151c", "#f1f8fc", "#a9c4d2", "#ffb454", "#ffb454", "#1a0d02", 4, "#ffb454"),
            "gate", new Look("gate", "gate-rest", "#03070d", "#0d1a28", "#f6f2ea", "#b9c4cd", "#4db4ea", "#f3ede4", "#17110a", 6, "#f3ede4"),
            "gallery", new Look("gallery", "gallery-rest", "#ece5d6", "#e2d9c7", "#2a2018", "#54483b", "#7a551c", "#2a2018", "#fbf7ee", 10, "#2a2018"),
            "gold", new Look("gold", "gold", "#0a0908", "#1c1914", "#f6f1e7", "#c2b8a5", "#ebc77f", "#e6c27d", "#1c1408", 18, "#e6c27d"),
            "day", new Look("day", "day", "#fff4d9", "#f1eadf", "#1d170e", "#5b5041", "#8a6420", "#8a6420", "#ffffff", 18, "#8a6420"),
            "grid", new Look("grid", "grid-live", "#02070a", "#0a2029", "#effcff", "#a9ccd6", "#8cecff", "#8cecff", "#01161d", 4, "#8cecff"));

    private static final Look[] WORN = {
            tone("night", "gold", "#0c0c0e", "#1a1a1e", "#29292e", "#f6f4f0", "#b9b5ad", "#e8c47c", "#e8c47c", "#1c1408", "#a8792a"),
            tone("light", "gold", "#f7f5f0", "#ffffff", "#ebe6db", "#1a1712", "#645d50", "#805606", "#7f5a14", "#ffffff", "#e3b85c"),
            tone("night", "coral", "#140d13", "#231920", "#33262f", "#fbf1ee", "#c6b2ba", "#f5a08a", "#f2937b", "#2c0f0a", "#a34a72"),
            tone("light", "coral", "#fbf4f1", "#ffffff", "#f3e2dc", "#2a1a1c", "#6f585b", "#a83f2b", "#b04a36", "#ffffff", "#f0a08c"),
            tone("night", "mint", "#0a1213", "#152021", "#223031", "#eff8f5", "#a9bfba", "#8adcc0", "#7fd3b6", "#06241c", "#4d6fa8"),
            tone("light", "mint", "#f1f8f5", "#ffffff", "#dceae5", "#12231f", "#4f635d", "#12694f", "#1c6f57", "#ffffff", "#8fd8bf"),
            tone("night", "sky", "#0b0f17", "#171d29", "#242c3c", "#f0f4fb", "#aeb9cb", "#94bff5", "#86b4ef", "#081c36", "#5a5fb0"),
            tone("light", "sky", "#f2f6fb", "#ffffff", "#dfe7f1", "#141d2b", "#55617a", "#265fa8", "#2c65ad", "#ffffff", "#9cc3f3"),
            tone("night", "ruby", "#140b0d", "#241619", "#352327", "#fbf0f0", "#c9b1b4", "#f29a9f", "#c9404e", "#ffffff", "#a5583a"),
            tone("light", "ruby", "#fbf3f3", "#ffffff", "#f1dfdf", "#2b1518", "#70555a", "#a62a3c", "#ab3345", "#ffffff", "#f0a3a6"),
            tone("night", "pistachio", "#0e110d", "#1a1f18", "#292f26", "#f4f7ef", "#b4bdab", "#c3dd8c", "#b9d67c", "#18200a", "#4e8a68"),
            tone("light", "pistachio", "#f6f8f0", "#ffffff", "#e5ead9", "#1b2113", "#5b634f", "#4d6a18", "#54701f", "#ffffff", "#c5dd8f"),
            tone("night", "turquoise", "#091215", "#142024", "#213136", "#eef7f8", "#a8bcc1", "#7fd0d8", "#6fc4cd", "#04242a", "#b5754a"),
            tone("light", "turquoise", "#f0f7f8", "#ffffff", "#dbe9eb", "#10242a", "#4e6369", "#0f6570", "#176b76", "#ffffff", "#e6b28c"),
            tone("night", "violet", "#100d17", "#1e1929", "#2d2739", "#f5f1fb", "#b8afc9", "#c3aef2", "#b8a1ee", "#1d1236", "#9a4f86"),
            tone("light", "violet", "#f6f3fb", "#ffffff", "#e7e0f1", "#1f172e", "#625874", "#6a47a8", "#6f4fae", "#ffffff", "#d3b4ee")};

    static Look of(String name, String tone) {
        Look old = ALL.get(name);
        if (old != null) return old;
        boolean day = "light".equals(name);
        for (Look l : WORN) if (l.pale() == day && l.tone.equals(tone)) return l;
        return WORN[day ? 1 : 0];
    }
}
