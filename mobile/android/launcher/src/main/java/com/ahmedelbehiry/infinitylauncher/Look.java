package com.ahmedelbehiry.infinitylauncher;

import android.graphics.Color;

import java.util.Map;

/** The two looks of this screen, made to be easy on the eyes by night and by day, and the seven of the app: their colours, and the room of those that have one. */
final class Look {
    final String name, room;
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
    }

    static int mix(int a, int b, float much) {
        return Color.rgb(Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * much), Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * much), Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * much));
    }

    private static String hex(int c) {
        return String.format("#%06x", c & 0xffffff);
    }

    /** The same look with words that stand out more. */
    Look sharp() {
        return new Look(name, room, hex(mix(night, pale() ? 0xffffffff : 0xff000000, 0.4f)), hex(field), hex(mix(text, pale() ? 0xff000000 : 0xffffffff, 0.7f)), hex(mix(soft, text, 0.75f)), hex(accent), hex(fill), hex(on), round, hex(gold));
    }

    /** The thin line round a card. */
    int line() {
        return text & 0xffffff | (pale() ? 0x14000000 : 0x18000000);
    }

    boolean pale() {
        return Color.luminance(night) > 0.5f;
    }

    private static final Map<String, Look> ALL = Map.of(
            "night", new Look("night", "cinema-live", "#000000", "#151518", "#f6f4f0", "#a9a69f", "#e8c47c", "#f6f4f0", "#09090b", 18, "#d8a640"),
            "light", new Look("light", "gallery-rest", "#f5f3ee", "#ffffff", "#16140f", "#69645a", "#96690f", "#16140f", "#f5f3ee", 18, "#d8a640"),
            "cinema", new Look("cinema", "cinema-live", "#0b0806", "#1f1812", "#fbf4e8", "#d6cab8", "#e9bd74", "#f0cf95", "#24160a", 14, "#f0cf95"),
            "stark", new Look("stark", "stark-live", "#020406", "#0b151c", "#f1f8fc", "#a9c4d2", "#ffb454", "#ffb454", "#1a0d02", 4, "#ffb454"),
            "gate", new Look("gate", "gate-rest", "#03070d", "#0d1a28", "#f6f2ea", "#b9c4cd", "#4db4ea", "#f3ede4", "#17110a", 6, "#f3ede4"),
            "gallery", new Look("gallery", "gallery-rest", "#ece5d6", "#e2d9c7", "#2a2018", "#54483b", "#7a551c", "#2a2018", "#fbf7ee", 10, "#2a2018"),
            "gold", new Look("gold", "gold", "#0a0908", "#1c1914", "#f6f1e7", "#c2b8a5", "#ebc77f", "#e6c27d", "#1c1408", 18, "#e6c27d"),
            "day", new Look("day", "day", "#fff4d9", "#f1eadf", "#1d170e", "#5b5041", "#8a6420", "#8a6420", "#ffffff", 18, "#8a6420"),
            "grid", new Look("grid", "grid-live", "#02070a", "#0a2029", "#effcff", "#a9ccd6", "#8cecff", "#8cecff", "#01161d", 4, "#8cecff"));

    static Look of(String name) {
        Look l = ALL.get(name);
        return l == null ? ALL.get("night") : l;
    }
}
