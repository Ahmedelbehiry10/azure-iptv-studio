package com.ahmedelbehiry.infinitylauncher;

import android.graphics.Color;

import java.util.Map;

/** The seven looks of the app: their colours, their room, and where its screen hangs on a picture of 1920 by 1080. */
final class Look {
    final String name, room;
    final int night, field, text, soft, accent, fill, on, round;
    final int[] screen;

    private Look(String name, String room, String night, String field, String text, String soft, String accent, String fill, String on, int round, int... screen) {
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
        this.screen = screen;
    }

    boolean pale() {
        return Color.luminance(night) > 0.5f;
    }

    private static final Map<String, Look> ALL = Map.of(
            "cinema", new Look("cinema", "cinema-live", "#0b0806", "#1f1812", "#fbf4e8", "#d6cab8", "#e9bd74", "#f0cf95", "#24160a", 14, 86, 168, 975, 600),
            "stark", new Look("stark", "stark-live", "#020406", "#0b151c", "#f1f8fc", "#a9c4d2", "#ffb454", "#ffb454", "#1a0d02", 4, 438, 207, 953, 536),
            "gate", new Look("gate", "gate-rest", "#03070d", "#0d1a28", "#f6f2ea", "#b9c4cd", "#4db4ea", "#f3ede4", "#17110a", 6, 330, 230, 760, 428),
            "gallery", new Look("gallery", "gallery-rest", "#ece5d6", "#e2d9c7", "#2a2018", "#54483b", "#7a551c", "#2a2018", "#fbf7ee", 10, 162, 134, 966, 542),
            "gold", new Look("gold", "gold", "#0a0908", "#1c1914", "#f6f1e7", "#c2b8a5", "#ebc77f", "#e6c27d", "#1c1408", 18, 470, 186, 800, 450),
            "day", new Look("day", "day", "#fff4d9", "#f1eadf", "#1d170e", "#5b5041", "#8a6420", "#8a6420", "#ffffff", 18, 162, 146, 940, 528),
            "grid", new Look("grid", "grid-live", "#02070a", "#0a2029", "#effcff", "#a9ccd6", "#8cecff", "#8cecff", "#01161d", 4, 300, 176, 900, 506));

    static Look of(String name) {
        Look l = ALL.get(name);
        return l == null ? ALL.get("cinema") : l;
    }
}
