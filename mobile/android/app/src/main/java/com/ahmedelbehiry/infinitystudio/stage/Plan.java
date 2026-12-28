package com.ahmedelbehiry.infinitystudio.stage;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** A page as the program told it, with everything measured for this screen. */
final class Plan {
    static final int FREE = 0, BELT = 1, WALL = 2, STACK = 3;

    /** One part of the page. */
    static final class Of {
        String id, title;
        int kind, cols, total, keep, from;
        float x, y, w, h, gx, gy, cw, ch, pad, tall;
        /** clip: what leaves it is cut. side: it stands beside the page, and the light goes back from it to where it came from. near: the light comes to the nearest, not to the last. */
        boolean clip, side, near, still;
        ArrayList<Item> items = new ArrayList<>();
        List<Of> rows = new ArrayList<>();
        JSONObject to;
        Item head;
    }

    final String id, film, art, artHow;
    final float[] hole;
    final boolean bare, raw, enter;
    final String focus;
    final List<Of> parts = new ArrayList<>();

    Plan(JSONObject j, Item.Press p) {
        id = j.optString("id");
        film = j.optString("film");
        JSONObject a = j.optJSONObject("art");
        art = a == null ? "" : a.optString("u");
        artHow = a == null ? "" : a.optString("how");
        JSONArray o = j.optJSONArray("hole");
        hole = o == null ? null : new float[]{(float) o.optDouble(0) * p.u, (float) o.optDouble(1) * p.u, (float) o.optDouble(2) * p.u, (float) o.optDouble(3) * p.u, (float) o.optDouble(4) * p.u};
        bare = j.optInt("bare") == 1;
        raw = j.optInt("raw") == 1;
        enter = j.optInt("enter") == 1;
        focus = j.optString("focus");
        JSONArray all = j.optJSONArray("parts");
        for (int i = 0; all != null && i < all.length(); i++) parts.add(part(all.optJSONObject(i), p));
    }

    static Of part(JSONObject j, Item.Press p) {
        Of f = new Of();
        float u = p.u;
        f.id = j.optString("id");
        f.kind = List.of("free", "belt", "wall", "stack").indexOf(j.optString("k", "free"));
        f.x = (float) j.optDouble("x", 0) * u;
        f.y = (float) j.optDouble("y", 0) * u;
        f.w = (float) j.optDouble("w", 1920) * u;
        f.h = (float) j.optDouble("h", 1080) * u;
        f.gx = (float) j.optDouble("gx", 0) * u;
        f.gy = (float) j.optDouble("gy", 0) * u;
        float cw = (float) j.optDouble("cw", 0), ch = (float) j.optDouble("ch", 0);
        f.cw = cw * u;
        f.ch = ch * u;
        f.pad = (float) j.optDouble("pad", 0);
        f.tall = (float) j.optDouble("tall", 0) * u;
        f.cols = Math.max(1, j.optInt("cols", 1));
        f.keep = j.optInt("keep");
        f.from = j.optInt("from");
        f.clip = j.optInt("clip") == 1;
        f.side = j.optInt("side") == 1;
        f.near = j.optInt("near") == 1;
        f.still = j.optInt("still") == 1;
        f.to = j.optJSONObject("to");
        if (j.has("head")) f.head = new Item(j.optJSONObject("head"), p, cw, ch);
        f.items = items(j.optJSONArray("items"), p, cw, ch);
        f.total = Math.max(j.optInt("total"), f.from + f.items.size());
        JSONArray rows = j.optJSONArray("rows");
        for (int i = 0; rows != null && i < rows.length(); i++) f.rows.add(part(rows.optJSONObject(i), p));
        return f;
    }

    static ArrayList<Item> items(JSONArray all, Item.Press p, float cw, float ch) {
        ArrayList<Item> out = new ArrayList<>();
        for (int i = 0; all != null && i < all.length(); i++) out.add(new Item(all.optJSONObject(i), p, cw, ch));
        return out;
    }
}
