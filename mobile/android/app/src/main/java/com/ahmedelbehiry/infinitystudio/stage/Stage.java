package com.ahmedelbehiry.infinitystudio.stage;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Matrix;
import android.graphics.Shader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.accessibility.AccessibilityManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.animation.DecelerateInterpolator;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;

import com.ahmedelbehiry.glass.Orb;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * What a television shows. The program behind it says what is on a page, and everything that is seen or moves is made here,
 * with the views of Android: the pages, the light that goes from one thing to the next, the rows that glide under it.
 */
@SuppressLint("ViewConstructor")
public final class Stage extends FrameLayout {
    /** Hears what the person does. */
    public interface Ear {
        void tell(String text);
    }

    /** Gives the bytes of a picture, made as wide as it is asked for. */
    public interface Pictures {
        InputStream open(String address, int wide) throws IOException;
    }

    /** A page, or what stands over it and asks something. */
    private final class Layer {
        final Block.Pad pad = new Block.Pad(getContext());
        final List<Block> parts = new ArrayList<>();
        Plan plan;
        Block lit, before;

        Block find(String id) {
            for (Block b : parts) if (b.of != null && b.of.id.equals(id)) return b;
            return null;
        }

        void light(Block to, boolean soft) {
            if (lit != null && lit != to) lit.light(false, soft);
            if (lit != to && lit != null && !lit.of.side) before = lit;
            lit = to;
            if (to != null) to.light(this == top(), soft);
        }

        void part(Plan.Of of, boolean fresh, int at) {
            Block b = find(of.id);
            if (b != null && kind(b) != of.kind) {
                drop(b);
                b = null;
            }
            boolean born = b == null;
            if (born) {
                b = of.kind == Plan.BELT ? new Belt(getContext(), Stage.this) : of.kind == Plan.WALL ? new Wall(getContext(), Stage.this) : of.kind == Plan.STACK ? new Stack(getContext(), Stage.this) : new Free(getContext(), Stage.this);
                pad.addView(b);
                parts.add(Math.min(at, parts.size()), b);
            }
            b.take(of, born || fresh);
        }

        void drop(Block b) {
            b.rest();
            pad.removeView(b);
            parts.remove(b);
            if (lit == b) lit = null;
            if (before == b) before = null;
        }
    }

    final Pics pics;
    final float dense;
    Skin skin = Skin.NIGHT;
    float u = 1, wide = 1920;
    boolean rtl = true;
    /** How long a step takes while an arrow is held, or nothing when none is. */
    float pace;

    private final Ear ear;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService setter = Executors.newSingleThreadExecutor();
    private final Map<String, String> icons = new HashMap<>();
    private final Art art;
    private final Layer base = new Layer();
    private Layer sheet;
    private final View dim;
    private final List<Block> chrome = new ArrayList<>();
    private final Cell note;
    private final Paint ground = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint smooth = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final RectF whole = new RectF();
    private Bitmap floor, laid;
    private String worn = "";
    private final Runnable settled = this::settle, quiet = this::hush;
    private final AccessibilityManager reader;
    private final Map<String, Integer> asked = new HashMap<>();
    private Orb orb;
    private View ring;
    private EditText pen;
    private String penId = "";
    private boolean up, late;
    /** Pages that were told before the size of the screen was known. */
    private final List<Runnable> waiting = new ArrayList<>();

    public Stage(Context c, Pictures from, Ear ear) {
        super(c);
        this.ear = ear;
        pics = new Pics(from::open);
        dense = c.getResources().getDisplayMetrics().density;
        reader = c.getSystemService(AccessibilityManager.class);
        setLayoutDirection(LAYOUT_DIRECTION_LTR);
        setClipChildren(false);
        setWillNotDraw(false);
        art = new Art(c, this);
        addView(art, whole());
        addView(base.pad, whole());
        dim = new View(c);
        dim.setVisibility(INVISIBLE);
        addView(dim, whole());
        note = new Cell(c, pics);
        note.setVisibility(INVISIBLE);
        addView(note);
        setVisibility(INVISIBLE);
    }

    private static LayoutParams whole() {
        return new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT);
    }

    private static int kind(Block b) {
        return b instanceof Belt ? Plan.BELT : b instanceof Wall ? Plan.WALL : b instanceof Stack ? Plan.STACK : Plan.FREE;
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        if (w <= 0 || h <= 0) return;
        boolean first = !late;
        late = true;
        // The drawings are 1920 by 1080. On a screen of another shape nothing leaves it.
        u = Math.min(w / 1920f, h / 1080f);
        wide = w;
        floor = null;
        if (first) for (Runnable r : new ArrayList<>(waiting)) r.run();
        else tell("size", null);
        waiting.clear();
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
        super.onLayout(changed, l, t, r, b);
        if (note.item != null) placeNote();
    }

    public boolean up() {
        return up;
    }

    /** The place on the page that the film shows through is left open. */
    @Override
    protected void onDraw(Canvas c) {
        Plan p = base.plan;
        if (p != null && p.film.equals("full")) return;
        Bitmap floor = floor();
        boolean open = p != null && p.hole != null;
        // What a picture hides is not painted under it.
        boolean hidden = !open && art.covers(whole);
        if (!open && !hidden) {
            if (skin.plain()) {
                c.drawColor(skin.bg);
                return;
            }
            whole.set(0, 0, getWidth(), getHeight());
            c.drawBitmap(floor, null, whole, smooth);
            return;
        }
        if (ground.getShader() == null || laid != floor) {
            laid = floor;
            BitmapShader s = new BitmapShader(floor, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            Matrix m = new Matrix();
            m.setScale(getWidth() / (float) floor.getWidth(), getHeight() / (float) floor.getHeight());
            s.setLocalMatrix(m);
            ground.setShader(s);
        }
        if (hidden) {
            around(c, whole.left, whole.top, whole.width(), whole.height());
            return;
        }
        float w = p.hole[2], h = p.hole[3], r = p.hole[4], x = rtl ? wide - p.hole[0] - w : p.hole[0], y = p.hole[1];
        around(c, x, y, w, h);
        for (int i = 0; i < 4; i++) {
            float cx = i % 2 == 0 ? x : x + w, cy = i < 2 ? y : y + h, sx = i % 2 == 0 ? r : -r, sy = i < 2 ? r : -r;
            Path corner = new Path();
            corner.moveTo(cx, cy);
            corner.lineTo(cx + sx, cy);
            corner.quadTo(cx + sx * 0.1f, cy + sy * 0.1f, cx, cy + sy);
            corner.close();
            c.drawPath(corner, ground);
        }
    }

    /** The ground on the four sides of a place. */
    private void around(Canvas c, float x, float y, float w, float h) {
        c.drawRect(0, 0, getWidth(), y, ground);
        c.drawRect(0, y + h, getWidth(), getHeight(), ground);
        c.drawRect(0, y, x, y + h, ground);
        c.drawRect(x + w, y, getWidth(), y + h, ground);
    }

    /** The ground of the page, at half the size of the screen. It is soft, so nothing of it is lost. */
    Bitmap floor() {
        if (floor == null) floor = skin.floor(Math.max(1, getWidth() / 2), Math.max(1, getHeight() / 2), rtl);
        return floor;
    }

    private Layer top() {
        return sheet != null ? sheet : base;
    }

    /* ---- what the program says ---- */

    public void hear(String text) {
        if (setter.isShutdown()) return;
        if (!late) {
            waiting.add(() -> hear(text));
            return;
        }
        Item.Press press = new Item.Press(getContext(), skin, u, rtl, icons);
        setter.execute(() -> {
            try {
                JSONObject j = new JSONObject(text);
                switch (j.optString("cmd")) {
                    case "show": {
                        Plan p = new Plan(j, press);
                        main.post(() -> show(p));
                        break;
                    }
                    case "sheet": {
                        Plan p = j.optInt("off") == 1 ? null : new Plan(j, press);
                        main.post(() -> sheet(p));
                        break;
                    }
                    case "chrome": {
                        List<Plan.Of> all = new ArrayList<>();
                        JSONArray a = j.getJSONArray("parts");
                        for (int i = 0; i < a.length(); i++) all.add(Plan.part(a.getJSONObject(i), press));
                        main.post(() -> chrome(all));
                        break;
                    }
                    case "set": {
                        Plan.Of of = Plan.part(j.getJSONObject("part"), press);
                        String page = j.optString("page");
                        main.post(() -> set(page, of));
                        break;
                    }
                    case "tail": {
                        ArrayList<Item> items = Plan.items(j.optJSONArray("items"), press, (float) j.optDouble("cw", 0), (float) j.optDouble("ch", 0));
                        main.post(() -> {
                            Block b = find(j.optString("page"), j.optString("part"));
                            if (b instanceof Wall) ((Wall) b).tail(j.optInt("from"), items, j.optInt("total"));
                            else if (b != null) tailBelt(b, items, j.optInt("from"), j.optInt("total"));
                        });
                        break;
                    }
                    case "one": {
                        Item it = new Item(j.getJSONObject("item"), press, (float) j.optDouble("cw", 0), (float) j.optDouble("ch", 0));
                        main.post(() -> {
                            Block b = find(j.optString("page"), j.optString("part"));
                            if (b instanceof Wall) ((Wall) b).one(it);
                        });
                        break;
                    }
                    case "note": {
                        Item it = new Item(j.getJSONObject("item"), press, 0, 0);
                        main.post(() -> note(it));
                        break;
                    }
                    case "icons": {
                        Map<String, String> got = new HashMap<>();
                        JSONObject all = j.getJSONObject("all");
                        for (Iterator<String> k = all.keys(); k.hasNext(); ) {
                            String n = k.next();
                            got.put(n, all.getString(n));
                        }
                        icons.putAll(got);
                        break;
                    }
                    default:
                        main.post(() -> small(j));
                }
            } catch (JSONException | RuntimeException wrong) {
                android.util.Log.w("Stage", "not understood", wrong);
            }
        });
    }

    /** Small things, that need nothing to be made ready. The look and the side of the words must be known before the next page is set. */
    public void now(JSONObject j) {
        String told = j.optString("look") + j.optString("skin");
        if (j.has("look") && !told.equals(worn)) {
            worn = told;
            boolean day = "day".equals(j.optString("look"));
            skin = j.has("skin") ? new Skin(day, j.optJSONObject("skin")) : day ? Skin.DAY : Skin.NIGHT;
            floor = null;
        }
        if (j.has("rtl") && rtl != j.optBoolean("rtl", true)) {
            rtl = !rtl;
            floor = null;
        }
        dim.setBackgroundColor((skin.bg & 0xffffff) | (skin.day ? 0xb3000000 : 0xb8000000));
        invalidate();
    }

    private void small(JSONObject j) {
        switch (j.optString("cmd")) {
            case "art":
                art.show(j.optString("u"), j.optString("how"));
                break;
            case "focus": {
                Block b = find("", j.optString("part"));
                if (b != null) {
                    if (j.has("item")) b.go(j.optString("item"), true);
                    top().light(b, true);
                    lit();
                }
                break;
            }
            case "orb":
                orb(j);
                break;
            case "write":
                write(j);
                break;
            case "write-off":
                unwrite();
                break;
            case "key":
                // A key of the remote in the hand. What the page does not take goes back to the program.
                if (!key(j.optString("k"))) try {
                    tell("key", new JSONObject().put("k", j.optString("k")));
                } catch (JSONException impossible) {
                    throw new IllegalStateException(impossible);
                }
                break;
            case "spin":
                spin(j.optInt("on") == 1);
                break;
            case "typed":
                if (pen != null && !pen.getText().toString().equals(j.optString("v"))) {
                    pen.setText(j.optString("v"));
                    pen.setSelection(pen.length());
                }
                break;
            case "dip":
                press();
                break;
            default:
        }
    }

    private Block find(String page, String part) {
        if (sheet != null && (page.isEmpty() || sheet.plan.id.equals(page))) {
            Block b = sheet.find(part);
            if (b != null || !page.isEmpty()) return b;
        }
        return !page.isEmpty() && (base.plan == null || !base.plan.id.equals(page)) ? null : base.find(part);
    }

    private void set(String page, Plan.Of of) {
        Layer in = sheet != null && sheet.plan.id.equals(page) ? sheet : base.plan != null && base.plan.id.equals(page) ? base : null;
        if (in == null) return;
        asked.remove(of.id);
        in.part(of, false, in.parts.size());
        if (in.lit == null || nothing(in.lit)) first(in, "");
        else if (in.lit == in.find(of.id)) lit();
    }

    private static boolean nothing(Block b) {
        return b.now() == null || b.now().still;
    }

    private void tailBelt(Block b, List<Item> items, int from, int total) {
        if (!(b instanceof Belt) || b.of.items.size() != from) return;
        b.of.items.addAll(items);
        b.of.total = Math.max(total, b.of.items.size());
        b.take(b.of, false);
    }

    private void chrome(List<Plan.Of> all) {
        for (Block b : new ArrayList<>(chrome)) {
            boolean there = false;
            for (Plan.Of of : all) there |= of.id.equals(b.of.id);
            if (!there) {
                chrome.remove(b);
                base.drop(b);
            }
        }
        for (Plan.Of of : all) {
            base.part(of, false, base.parts.size());
            Block b = base.find(of.id);
            if (!chrome.contains(b)) chrome.add(b);
            // The names of the signs beside the page stand over it.
            b.setTranslationZ(2);
            b.setVisibility(base.plan != null && base.plan.bare ? INVISIBLE : VISIBLE);
        }
    }

    private void show(Plan p) {
        boolean same = base.plan != null && base.plan.id.equals(p.id);
        base.plan = p;
        asked.clear();
        for (Block b : new ArrayList<>(base.parts)) {
            if (chrome.contains(b)) continue;
            boolean stays = false;
            for (Plan.Of of : p.parts) stays |= same && of.id.equals(b.of.id);
            if (!stays) base.drop(b);
        }
        for (int i = 0; i < p.parts.size(); i++) base.part(p.parts.get(i), !same, i);
        for (Block b : chrome) b.setVisibility(p.bare ? INVISIBLE : VISIBLE);
        if (p.bare && chrome.contains(base.lit)) {
            base.lit.light(false, false);
            base.lit = null;
        }
        art.show(p.art, p.artHow);
        invalidate();
        if (!same) {
            base.before = null;
            // The page comes in from the side that the words go to, a little way and at once. Its first picture takes the longest to draw,
            // so the way begins with the one after it: otherwise a slow box shows only the end of the motion.
            List<Block> come = new ArrayList<>();
            for (Block b : base.parts) {
                if (chrome.contains(b)) continue;
                b.animate().cancel();
                b.setTranslationX((rtl ? -44 : 44) * u);
                come.add(b);
            }
            postOnAnimation(() -> postOnAnimation(() -> {
                for (Block b : come) b.animate().translationX(0).setDuration(260).setInterpolator(new DecelerateInterpolator(2.2f)).start();
            }));
        }
        if (!p.focus.isEmpty() && (!same || p.enter)) first(base, p.focus);
        else if (base.lit == null || nothing(base.lit)) first(base, p.focus);
        else lit();
        if (!up) {
            up = true;
            setVisibility(VISIBLE);
        }
    }

    /** The light goes to what the page names, or to the first thing that can be chosen. */
    private void first(Layer in, String focus) {
        String[] way = focus.split("/", 2);
        Block b = way[0].isEmpty() ? null : in.find(way[0]);
        if (b != null && way.length > 1 && b.go(way[1], false)) {
            in.light(b, false);
            lit();
            return;
        }
        if (b != null && b.enter(null, Block.DOWN)) {
            in.light(b, false);
            lit();
            return;
        }
        for (Block x : in.parts) {
            if (chrome.contains(x) || x.of.side || !x.enter(null, Block.DOWN)) continue;
            in.light(x, false);
            lit();
            return;
        }
        for (Block x : chrome)
            if (in == base && !in.plan.bare && x.enter(null, Block.DOWN)) {
                in.light(x, false);
                lit();
                return;
            }
        in.light(null, false);
    }

    private void sheet(Plan p) {
        if (p == null) {
            if (sheet == null) return;
            Layer gone = sheet;
            sheet = null;
            unwrite();
            for (Block b : gone.parts) b.rest();
            gone.pad.animate().translationY(30 * u).setDuration(110).withEndAction(() -> removeView(gone.pad)).start();
            dim.animate().alpha(0).setDuration(140).withEndAction(() -> {
                if (sheet == null) dim.setVisibility(INVISIBLE);
            }).start();
            if (base.lit != null) base.lit.light(true, true);
            lit();
            return;
        }
        boolean same = sheet != null && sheet.plan.id.equals(p.id), over = sheet != null;
        if (!same) {
            if (over) {
                for (Block b : sheet.parts) b.rest();
                removeView(sheet.pad);
            } else if (base.lit != null) base.lit.light(false, true);
            sheet = new Layer();
            addView(sheet.pad, indexOfChild(dim) + 1, whole());
            if (!over) {
                dim.animate().cancel();
                dim.setAlpha(0);
                dim.setVisibility(VISIBLE);
                dim.animate().alpha(1).setDuration(180).start();
                sheet.pad.setTranslationY(44 * u);
                sheet.pad.animate().translationY(0).setDuration(220).setInterpolator(new DecelerateInterpolator(2.2f)).start();
            }
        }
        sheet.plan = p;
        for (Block b : new ArrayList<>(sheet.parts)) {
            boolean stays = false;
            for (Plan.Of of : p.parts) stays |= of.id.equals(b.of.id);
            if (!stays) sheet.drop(b);
        }
        for (int i = 0; i < p.parts.size(); i++) sheet.part(p.parts.get(i), !same, i);
        if (!same || sheet.lit == null || nothing(sheet.lit)) first(sheet, p.focus);
        else lit();
    }

    private void note(Item it) {
        note.show(it, skin);
        note.bringToFront();
        placeNote();
        note.setVisibility(VISIBLE);
        note.animate().cancel();
        note.setTranslationY(40 * u);
        note.setAlpha(0);
        note.animate().translationY(0).alpha(1).setDuration(200).setInterpolator(new DecelerateInterpolator(2)).start();
        main.removeCallbacks(quiet);
        main.postDelayed(quiet, 3600);
        note.announceForAccessibility(it.told());
    }

    private void placeNote() {
        int w = Math.round(note.item.w), h = Math.round(note.item.h), x = Math.round((getWidth() - w) / 2f), y = Math.round(getHeight() - h - 72 * u);
        note.layout(x, y, x + w, y + h);
    }

    private void hush() {
        note.animate().translationY(30 * u).alpha(0).setDuration(160).withEndAction(() -> note.setVisibility(INVISIBLE)).start();
    }

    /** A ring that turns while the film is awaited. It is turned by the graphics processor alone. */
    private void spin(boolean on) {
        if (on == (ring != null)) return;
        if (!on) {
            removeView(ring);
            ring = null;
            return;
        }
        int s = Math.round(104 * u);
        Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeWidth(7 * u);
        line.setStrokeCap(Paint.Cap.ROUND);
        ring = new View(getContext()) {
            @Override
            protected void onDraw(Canvas c) {
                float e = line.getStrokeWidth();
                line.setColor(0x40ffffff);
                c.drawArc(e, e, getWidth() - e, getHeight() - e, 0, 360, false, line);
                line.setColor(skin.day ? skin.two : skin.gold);
                c.drawArc(e, e, getWidth() - e, getHeight() - e, -90, 90, false, line);
            }

            @Override
            public boolean hasOverlappingRendering() {
                return false;
            }
        };
        addView(ring, new LayoutParams(s, s, Gravity.CENTER));
        turn();
    }

    private void turn() {
        View it = ring;
        if (it != null && android.animation.ValueAnimator.areAnimatorsEnabled()) it.animate().rotationBy(360).setDuration(900).setInterpolator(new android.view.animation.LinearInterpolator()).withEndAction(this::turn).start();
    }

    private void orb(JSONObject j) {
        if (j.optInt("off") == 1) {
            if (orb != null) removeView(orb);
            orb = null;
            return;
        }
        int s = Math.round((float) j.optDouble("s", 320) * u), x = Math.round((float) j.optDouble("x", 0) * u), y = Math.round((float) j.optDouble("y", 0) * u);
        if (j.has("s")) {
            if (rtl) x = Math.round(wide) - x - s;
            if (orb == null) {
                orb = new Orb(getContext(), android.animation.ValueAnimator.areAnimatorsEnabled(), true);
                addView(orb, indexOfChild(base.pad) + 1);
            }
            LayoutParams at = new LayoutParams(s, s, Gravity.TOP | Gravity.LEFT);
            at.leftMargin = x;
            at.topMargin = y;
            orb.setLayoutParams(at);
        }
        if (orb == null) return;
        orb.dye(skin.gold, skin.two, skin.day);
        if (j.has("does")) orb.does("hears".equals(j.optString("does")) ? Orb.HEARS : "speaks".equals(j.optString("does")) ? Orb.SPEAKS : Orb.REST);
        if (j.has("think")) orb.think(j.optInt("think") == 1);
        if (j.has("level")) orb.level((float) j.optDouble("level", 0));
        if (j.has("wave")) orb.wave(j.optInt("wave"));
    }

    /* ---- words that are written with the keyboard of the television ---- */

    private void write(JSONObject j) {
        unwrite();
        penId = j.optString("id");
        pen = new EditText(getContext());
        pen.setTypeface(Skin.letters(getContext(), 600));
        pen.setTextSize(TypedValue.COMPLEX_UNIT_PX, (float) j.optDouble("s", 30) * u);
        pen.setTextColor(skin.ink);
        pen.setHintTextColor((skin.soft & 0xffffff) | 0xb0000000);
        pen.setHint(j.optString("hint"));
        pen.setSingleLine(true);
        pen.setGravity(Gravity.CENTER_VERTICAL | (rtl ? Gravity.RIGHT : Gravity.LEFT));
        GradientDrawable box = new GradientDrawable();
        box.setColor(skin.card2);
        box.setCornerRadius((float) j.optDouble("r", 28) * u);
        box.setStroke(Math.max(2, Math.round(3 * u)), skin.ring);
        pen.setBackground(box);
        pen.setPadding(Math.round(32 * u), 0, Math.round(32 * u), 0);
        String kind = j.optString("kind");
        pen.setInputType(kind.equals("password") ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD : kind.equals("url") ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI : kind.equals("number") ? InputType.TYPE_CLASS_NUMBER : InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        pen.setImeOptions(EditorInfo.IME_FLAG_NO_EXTRACT_UI | EditorInfo.IME_FLAG_NO_FULLSCREEN | (j.optInt("find") == 1 ? EditorInfo.IME_ACTION_SEARCH : EditorInfo.IME_ACTION_DONE));
        pen.setText(j.optString("v"));
        pen.setSelection(pen.length());
        pen.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                tellPen("typed", s.toString());
            }
        });
        pen.setOnEditorActionListener((v, what, key) -> {
            String text = pen == null ? "" : pen.getText().toString();
            tellPen("wrote", text);
            unwrite();
            return true;
        });
        int w = Math.round((float) j.optDouble("w", 900) * u), h = Math.round((float) j.optDouble("h", 84) * u), x = Math.round((float) j.optDouble("x", 141) * u);
        LayoutParams at = new LayoutParams(w, h, Gravity.TOP | Gravity.LEFT);
        at.leftMargin = rtl ? Math.round(wide) - x - w : x;
        at.topMargin = Math.round((float) j.optDouble("y", 160) * u);
        addView(pen, at);
        pen.setFocusableInTouchMode(true);
        pen.requestFocus();
        EditText mine = pen;
        pen.postDelayed(() -> {
            if (pen == mine) getContext().getSystemService(InputMethodManager.class).showSoftInput(mine, 0);
        }, 60);
    }

    private void tellPen(String what, String text) {
        try {
            tell(what, new JSONObject().put("id", penId).put("v", text));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    public boolean writes() {
        return pen != null;
    }

    /** The keyboard was sent away, so the line that it wrote in goes too. */
    public void unwrite() {
        if (pen == null) return;
        EditText gone = pen;
        pen = null;
        getContext().getSystemService(InputMethodManager.class).hideSoftInputFromWindow(gone.getWindowToken(), 0);
        removeView(gone);
        tellPen("unwrote", "");
        requestFocus();
    }

    /* ---- the keys ---- */

    private String held = "";
    private long heardAt;
    private float wait;
    private long frameAt;
    private int steps;
    private final android.view.Choreographer.FrameCallback runs = this::run;
    private final Runnable again = this::again;

    /**
     * An arrow that is held. The remote says so ten to thirty times in a second, and not evenly, so its words only say that it is still down:
     * the steps are taken here, by the clock of the screen, and what moves flows on at one pace from the first to the last.
     */
    public boolean hold(String name) {
        Layer in = top();
        if (!up || in.plan == null || in.plan.raw || in.lit == null || in.lit.now() == null || !in.lit.now().own.isEmpty()) return false;
        heardAt = android.os.SystemClock.uptimeMillis();
        if (name.equals(held)) return true;
        free();
        held = name;
        steps = 0;
        wait = 0;
        frameAt = 0;
        android.view.Choreographer.getInstance().postFrameCallback(runs);
        return true;
    }

    /** It was let go. */
    public void free() {
        if (held.isEmpty()) return;
        held = "";
        pace = 0;
        android.view.Choreographer.getInstance().removeFrameCallback(runs);
        main.removeCallbacks(again);
        Layer in = top();
        if (in.lit != null) in.lit.calm();
        pics.hurry(false);
        lit();
    }

    private void run(long now) {
        if (held.isEmpty()) return;
        // Some remotes lose the word that the key went up.
        if (android.os.SystemClock.uptimeMillis() - heardAt > 420) {
            free();
            return;
        }
        float past = frameAt == 0 ? 0 : Math.min(0.1f, (now - frameAt) / 1e9f);
        frameAt = now;
        wait -= past;
        if (wait <= 0) {
            Layer in = top();
            if (in.lit == null || in.lit.now() == null || !in.lit.now().own.isEmpty()) {
                free();
                return;
            }
            Block on = in.lit;
            int way = way(held);
            // It begins slowly and is at its full pace after four steps.
            pace = on.pace(way) * (1 + 0.5f * Math.max(0, 4 - steps) / 4);
            wait = Math.max(0, wait + pace);
            steps++;
            if (steps == 2) pics.hurry(true);
            int was = placeOf(on);
            String row = partOf(on);
            key(held + "+");
            if (held.isEmpty()) return;
            // At the end there is nothing more to flow to.
            if (in != top() || in.lit != on) {
                float full = pace;
                pace = 0;
                on.calm();
                pace = full;
                if (in == top()) wait = Math.max(wait, 0.2f);
            } else if (placeOf(on) == was && partOf(on).equals(row)) {
                String end = held;
                free();
                held = end;
                heardAt = android.os.SystemClock.uptimeMillis();
                ends();
                return;
            }
        }
        android.view.Choreographer.getInstance().postFrameCallback(runs);
    }

    /** The key is still down at the end of the row: it is only listened to, until it goes up. More of the row may come. */
    private void ends() {
        main.removeCallbacks(again);
        main.postDelayed(again, 200);
    }

    private void again() {
        if (held.isEmpty()) return;
        if (android.os.SystemClock.uptimeMillis() - heardAt > 420) {
            held = "";
            return;
        }
        steps = 2;
        wait = 0;
        frameAt = 0;
        android.view.Choreographer.getInstance().postFrameCallback(runs);
    }

    private int way(String k) {
        return k.equals("up") ? Block.UP : k.equals("down") ? Block.DOWN : k.equals(rtl ? "right" : "left") ? Block.START : k.equals(rtl ? "left" : "right") ? Block.END : -1;
    }

    /** Takes the arrows and the round key. What it does not take is for the program. */
    public boolean key(String name) {
        boolean held = name.endsWith("+");
        // Another key, or the same one anew, ends what was held.
        if (!held) free();
        String k = held ? name.substring(0, name.length() - 1) : name;
        Layer in = top();
        if (!up || in.plan == null || in.plan.raw) return false;
        int way = way(k);
        if (way < 0) {
            if (!k.equals("ok") && !k.equals("hold")) return false;
            if (in.lit == null || nothing(in.lit)) return false;
            press();
            send(k, in);
            return true;
        }
        if (in.lit == null) {
            first(in, "");
            return true;
        }
        Item now = in.lit.now();
        if (now != null && now.own.contains(way == Block.UP ? "u" : way == Block.DOWN ? "d" : way == Block.START ? "s" : "e")) {
            try {
                tell("own", new JSONObject().put("part", partOf(in.lit)).put("item", now.id).put("way", way == Block.START ? -1 : way == Block.END ? 1 : way == Block.UP ? 2 : -2).put("held", held));
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
            return true;
        }
        int done = in.lit.move(way);
        if (done == Block.LEAVES) leave(in, way, held);
        else if (done == Block.MOVED) lit();
        return true;
    }

    private void press() {
        Layer in = top();
        Cell c = in.lit == null ? null : in.lit.cell(in.lit.lit);
        if (c != null) c.dip();
    }

    private void leave(Layer in, int way, boolean held) {
        Block from = in.lit;
        String to = from.of.to == null ? "" : from.of.to.optString(way == Block.UP ? "up" : way == Block.DOWN ? "down" : way == Block.START ? "start" : "end");
        // A key that is held does not run out of the page.
        if (held && (way == Block.START || way == Block.END)) return;
        if (to.equals("-")) return;
        if (to.startsWith("!")) {
            try {
                tell("leave", new JSONObject().put("part", partOf(from)).put("way", to.substring(1)));
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
            return;
        }
        RectF at = from.spot();
        Block next = to.isEmpty() ? null : in.find(to);
        if (next == null && from.of.side && in.before != null && in.parts.contains(in.before) && way == Block.END) next = in.before;
        if (next == null) {
            float least = Float.MAX_VALUE;
            for (Block b : in.parts) {
                if (b == from || b.getVisibility() != VISIBLE) continue;
                List<RectF> all = new ArrayList<>();
                b.places(all);
                for (RectF r : all) {
                    float far = far(at, r, side(way, rtl));
                    if (far < least) {
                        least = far;
                        next = b;
                    }
                }
            }
        }
        if (next == null || !next.enter(next == in.before && from.of.side ? null : at, way)) return;
        in.light(next, true);
        lit();
    }

    /** START and END by the way that the words go, as the left and the right of the screen. */
    static int side(int way, boolean rtl) {
        return way < 2 || !rtl ? way : way == Block.START ? Block.END : Block.START;
    }

    /** How far it is from one place to another in one direction, or nothing if it is not there. `way` is of the screen: 2 is left, 3 is right. */
    static float far(RectF a, RectF b, int way) {
        float on, by;
        if (way == Block.UP || way == Block.DOWN) {
            on = way == Block.DOWN ? b.top - a.bottom : a.top - b.bottom;
            float mid = way == Block.DOWN ? b.centerY() - a.centerY() : a.centerY() - b.centerY();
            if (mid <= Math.min(a.height(), b.height()) * 0.5f) return Float.MAX_VALUE;
            by = Math.max(0, Math.max(b.left - a.right, a.left - b.right)) * 2 + Math.abs(a.centerX() - b.centerX()) * 0.12f;
        } else {
            on = way == Block.END ? b.left - a.right : a.left - b.right;
            float mid = way == Block.END ? b.centerX() - a.centerX() : a.centerX() - b.centerX();
            if (mid <= Math.min(a.width(), b.width()) * 0.4f) return Float.MAX_VALUE;
            by = Math.max(0, Math.max(b.top - a.bottom, a.top - b.bottom)) * 4 + Math.abs(a.centerY() - b.centerY()) * 0.12f;
        }
        return Math.max(0, on) + by;
    }

    void tapped(Block b, Cell c) {
        Layer in = top();
        if (!in.parts.contains(b) && !(b.getParent() != null && b.getParent().getParent() instanceof Stack) || c.item == null || c.item.still) return;
        Block whole = in.parts.contains(b) ? b : (Block) b.getParent().getParent();
        whole.go(c.item.id, true);
        in.light(whole, true);
        lit();
        press();
        send("ok", in);
    }

    /* ---- what the person did ---- */

    private static String partOf(Block b) {
        return b instanceof Stack ? ((Stack) b).of() : b.of.id;
    }

    private static int placeOf(Block b) {
        return b instanceof Stack ? ((Stack) b).at() : b.lit;
    }

    private void send(String what, Layer in) {
        Item it = in.lit == null ? null : in.lit.now();
        if (it == null) return;
        try {
            tell(what, new JSONObject().put("page", in.plan.id).put("part", partOf(in.lit)).put("item", it.id).put("n", placeOf(in.lit)));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void tell(String what, JSONObject with) {
        try {
            ear.tell((with == null ? new JSONObject() : with).put("did", what).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** The program hears of the light only when it rests, so that nothing is made ready for what is only passed. */
    private void lit() {
        main.removeCallbacks(settled);
        main.postDelayed(settled, 170);
        if (reader != null && reader.isEnabled()) {
            Layer in = top();
            Cell c = in.lit == null ? null : in.lit.cell(in.lit.lit);
            if (c != null) c.performAccessibilityAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS, null);
        }
    }

    private void settle() {
        Layer in = top();
        if (in.plan != null) send("at", in);
    }

    void more(String part, int from) {
        Integer had = asked.get(part);
        if (had != null && had == from) return;
        asked.put(part, from);
        try {
            tell("more", new JSONObject().put("part", part).put("from", from));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** Where the light is, for the trials. */
    public JSONObject state() throws JSONException {
        Layer in = top();
        JSONObject out = new JSONObject().put("up", up).put("page", in.plan == null ? "" : in.plan.id).put("sheet", sheet != null).put("writes", pen != null);
        Item it = in.lit == null ? null : in.lit.now();
        if (it == null) return out;
        RectF r = in.lit.spot();
        return out.put("part", partOf(in.lit)).put("item", it.id).put("n", placeOf(in.lit)).put("says", it.told()).put("at", new JSONArray().put(Math.round(r.left / u)).put(Math.round(r.top / u)).put(Math.round(r.width() / u)).put(Math.round(r.height() / u)));
    }

    public void small() {
        pics.small();
    }

    /** The program behind the page has gone and comes again: nothing here may be pressed until then. */
    public void rest() {
        free();
        up = false;
        setVisibility(INVISIBLE);
        base.plan = null;
        sheet(null);
    }

    public void close() {
        main.removeCallbacksAndMessages(null);
        setter.shutdownNow();
        pics.close();
    }
}
