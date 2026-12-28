package com.ahmedelbehiry.infinitystudio.stage;

import android.graphics.Path;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.TextUtils;

import androidx.core.graphics.PathParser;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Map;

/** One thing on the screen as it was told: its place, and the parts it is drawn of. All that takes time, the setting of the words above all, is done here, away from the screen. */
final class Item {
    static final int TEXT = 0, BOX = 1, PICTURE = 2, ICON = 3, BAR = 4, LINES = 5, SHADE = 6;

    /** What the parts are made with. */
    static final class Press {
        final android.content.Context app;
        final Skin skin;
        final float u;
        final boolean rtl;
        final Map<String, String> icons;

        Press(android.content.Context app, Skin skin, float u, boolean rtl, Map<String, String> icons) {
            this.app = app;
            this.skin = skin;
            this.u = u;
            this.rtl = rtl;
            this.icons = icons;
        }
    }

    static final class Part {
        int kind, colour, lit, how, line;
        float x, y, w, h, r, thick, part;
        boolean instead, rtl, only;
        String address;
        Layout words;
        /** The words as they were drawn last, when they stand outside of their own thing. */
        android.graphics.Picture drawn;
        int inked;
        Path path;
        int[] shades;
        float[] stops;
        float x1, y1, x2, y2;
    }

    final String id, raw, says, own;
    final float x, y, w, h, r, zoom;
    final int fill, line;
    final boolean card, fills, turns, rings, chosen, off, still;
    final Part[] parts;
    /** The look whose colours it was made with. */
    final Skin skin;

    Item(JSONObject j, Press p, float cw, float ch) {
        raw = j.toString();
        skin = p.skin;
        id = j.optString("id");
        says = j.optString("say");
        own = j.optString("own");
        x = (float) j.optDouble("x", 0) * p.u;
        y = (float) j.optDouble("y", 0) * p.u;
        w = (float) j.optDouble("w", cw) * p.u;
        h = (float) j.optDouble("h", ch) * p.u;
        r = Math.min((float) j.optDouble("r", 0) * p.u, h / 2);
        zoom = (float) j.optDouble("z", 1);
        String f = j.optString("f");
        fill = p.skin.colour(f);
        // A card has a little light at its top, and a thin line where it ends.
        card = f.equals("card");
        line = card ? p.skin.line : 0;
        fills = j.optInt("lit") == 1;
        boolean some = false;
        JSONArray drawn = j.optJSONArray("p");
        for (int i = 0; drawn != null && i < drawn.length(); i++) some |= drawn.optJSONObject(i).optInt("o") == 1;
        turns = fills || some;
        rings = j.optInt("lit") == 2;
        chosen = j.optInt("sel") == 1;
        off = j.optInt("off") == 1;
        still = j.optInt("no") == 1 || off;
        JSONArray all = j.optJSONArray("p");
        parts = new Part[all == null ? 0 : all.length()];
        for (int i = 0; i < parts.length; i++) parts[i] = part(all.optJSONObject(i), p);
    }

    private Part part(JSONObject j, Press p) {
        Part a = new Part();
        float u = p.u;
        a.w = (float) j.optDouble("w", w / u) * u;
        a.h = (float) j.optDouble("h", 0) * u;
        a.x = (float) j.optDouble("x", 0) * u;
        a.y = (float) j.optDouble("y", 0) * u;
        a.r = (float) j.optDouble("r", 0) * u;
        a.rtl = p.rtl && j.optInt("ltr") == 0;
        a.instead = j.optInt("e") == 1;
        a.only = j.optInt("o") == 1;
        a.colour = p.skin.colour(j.optString("c", "ink"));
        a.lit = j.has("cl") ? p.skin.colour(j.optString("cl")) : fills && j.optInt("keep") == 0 ? p.skin.on : a.colour;
        switch (j.optString("k")) {
            case "t":
                a.kind = TEXT;
                words(a, j, p);
                break;
            case "r":
                a.kind = BOX;
                a.line = j.optString("c").equals("card") ? p.skin.line : 0;
                a.thick = (float) j.optDouble("s", 0) * u;
                break;
            case "p":
                a.kind = PICTURE;
                a.address = j.optString("u");
                a.how = j.optInt("how");
                break;
            case "i":
                a.kind = ICON;
                String d = p.icons.get(j.optString("v"));
                if (a.h == 0) a.h = a.w;
                a.thick = (float) j.optDouble("s", 2);
                a.part = d != null && d.startsWith("*") ? 1 : 0;
                try {
                    a.path = d == null ? null : PathParser.createPathFromPathData(d.startsWith("*") ? d.substring(1) : d);
                } catch (RuntimeException broken) {
                    a.path = null;
                }
                break;
            case "b":
                a.kind = BAR;
                a.part = Math.max(0, Math.min(1, (float) j.optDouble("v", 0)));
                break;
            case "l":
                a.kind = LINES;
                a.thick = (float) j.optDouble("s", 2) * u;
                try {
                    a.path = PathParser.createPathFromPathData(j.optString("d"));
                } catch (RuntimeException broken) {
                    a.path = null;
                }
                if (a.path != null) {
                    android.graphics.Matrix m = new android.graphics.Matrix();
                    m.setScale(p.rtl ? -u : u, u);
                    if (p.rtl) m.postTranslate(a.w, 0);
                    a.path.transform(m);
                }
                break;
            default:
                a.kind = SHADE;
                JSONArray cs = j.optJSONArray("cs"), at = j.optJSONArray("at"), way = j.optJSONArray("way");
                int n = cs == null ? 0 : cs.length();
                a.shades = new int[n];
                a.stops = new float[n];
                for (int i = 0; i < n; i++) {
                    a.shades[i] = p.skin.colour(cs.optString(i));
                    a.stops[i] = at == null ? i / (float) Math.max(1, n - 1) : (float) at.optDouble(i);
                }
                a.x1 = way == null ? 0 : (float) way.optDouble(0) * u;
                a.y1 = way == null ? 0 : (float) way.optDouble(1) * u;
                a.x2 = way == null ? a.w : (float) way.optDouble(2) * u;
                a.y2 = way == null ? 0 : (float) way.optDouble(3) * u;
                if (p.rtl) {
                    a.x1 = a.w - a.x1;
                    a.x2 = a.w - a.x2;
                }
        }
        if (p.rtl) a.x = w - a.x - a.w;
        return a;
    }

    private static void words(Part a, JSONObject j, Press p) {
        String v = j.optString("v");
        float size = (float) j.optDouble("s", 26) * p.u, tall = (float) j.optDouble("lh", 1.4) * size;
        int most = Math.max(1, j.optInt("n", 1)), wide = Math.max(1, Math.round(a.w));
        TextPaint pen = new TextPaint(TextPaint.ANTI_ALIAS_FLAG | TextPaint.SUBPIXEL_TEXT_FLAG);
        pen.setTypeface(Skin.letters(p.app, j.optInt("b", 500)));
        pen.setTextSize(size);
        if (most == 1) {
            float is = pen.measureText(v);
            if (is > wide && is < wide * 1.08f) pen.setTextScaleX(wide / is * 0.995f);
        }
        boolean mine = v.isEmpty() ? p.rtl : (p.rtl ? TextDirectionHeuristics.FIRSTSTRONG_RTL : TextDirectionHeuristics.FIRSTSTRONG_LTR).isRtl(v, 0, v.length());
        String side = j.optString("a");
        Layout.Alignment by = side.equals("c") ? Layout.Alignment.ALIGN_CENTER : (mine == p.rtl) != side.equals("e") ? Layout.Alignment.ALIGN_NORMAL : Layout.Alignment.ALIGN_OPPOSITE;
        float own = pen.getFontMetrics().descent - pen.getFontMetrics().ascent;
        a.words = StaticLayout.Builder.obtain(v, 0, v.length(), pen, wide).setAlignment(by).setMaxLines(most).setEllipsize(TextUtils.TruncateAt.END).setIncludePad(false)
                .setTextDirection(p.rtl ? TextDirectionHeuristics.FIRSTSTRONG_RTL : TextDirectionHeuristics.FIRSTSTRONG_LTR).setLineSpacing(tall - own, 1)
                .setBreakStrategy(j.optInt("bal") == 1 ? android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED : android.graphics.text.LineBreaker.BREAK_STRATEGY_SIMPLE).build();
        // The words stand in the middle of the height of their lines, as they do on a page.
        float is = a.words.getLineCount() * tall;
        if (a.h == 0) a.h = is;
        a.r = (a.h - is) / 2 + (tall - own) / 2;
    }

    /** What is told of it to a person who does not see it. */
    String told() {
        if (!says.isEmpty()) return says;
        StringBuilder s = new StringBuilder();
        for (Part a : parts) if (a.kind == TEXT) s.append(a.words.getText()).append(' ');
        return s.toString().trim();
    }
}
