package com.ahmedelbehiry.infinitylauncher;

import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** The assistant on the first screen. What is asked of this screen is done at once and seen behind it. Everything else goes on to the assistant of Infinity Studio with the words that were said. */
final class Mind {
    private final Home home;
    private Orb orb;
    private TextView answer, asked;
    private EditText type;
    private String said = "", reply = "";
    private int stood;
    private final Speech speech;
    private boolean fresh, hears;
    /** The page is drawn anew under it: what it hears and says goes on. */
    boolean stays;
    private int letters;

    /** What is heard and said moves the ball and brings the words to light. */
    private final Speech.Told told = new Speech.Told() {
        @Override
        public void heard(String words, boolean whole) {
            if (!shown()) return;
            hear(words);
            if (!whole) return;
            hears = false;
            if (words.isEmpty()) tell(home.say("mind-again"));
            else obey(words);
        }

        @Override
        public void loud(float much) {
            if (shown()) orb.level(much);
        }

        @Override
        public void said(int letters, boolean over) {
            Mind.this.letters = letters;
            if (!shown()) return;
            light(letters);
            if (over) orb.does(Orb.REST);
        }
    };

    Mind(Home home) {
        this.home = home;
        speech = new Speech(home, told);
    }

    boolean shown() {
        Home.Layer l = home.top();
        return l != null && "mind".equals(l.kind) && orb != null;
    }

    /** It stops hearing and speaking, since nobody looks any more. */
    void quiet() {
        if (stays) return;
        hears = false;
        speech.deaf();
        speech.hush();
    }

    void end() {
        speech.close();
    }

    boolean types() {
        return shown() && type.getVisibility() == View.VISIBLE;
    }

    /** The person speaks to the phone: how loud, and the words so far. */
    void phone(String of) {
        JSONObject x;
        try {
            x = new JSONObject(of);
        } catch (JSONException broken) {
            return;
        }
        String s = x.optString("s");
        if ("off".equals(s)) {
            if (shown() && hears) {
                hears = false;
                orb.does(Orb.REST);
                answer.setText(home.say("mind-ask"));
            }
            return;
        }
        if ("on".equals(s) || !hears) listens();
        if (x.has("v")) orb.level((float) x.optDouble("v", 0));
        if (!x.optString("text").isEmpty()) hear(x.optString("text"));
    }

    /** Said to the phone, whole. */
    void ask(String words) {
        if (!shown()) {
            home.shutAll();
            open("", "", 0);
        }
        hears = false;
        obey(words);
    }

    private void listens() {
        if (!shown()) {
            home.shutAll();
            open("", "", 0);
        }
        speech.hush();
        hears = true;
        orb.does(Orb.HEARS);
        answer.setText(home.say("mind-hears"));
        asked.setText("");
    }

    private void hear(String words) {
        asked.setText(words);
    }

    /** By the microphone of the television itself. Android asks the person the first time. */
    void listen() {
        if (hears) {
            quiet();
            orb.does(Orb.REST);
            answer.setText(home.say("mind-ask"));
            return;
        }
        if (home.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            home.requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 7);
            return;
        }
        listens();
        speech.listen("ar".equals(home.tongue()) ? "ar-EG" : home.tongue());
    }

    void again() {
        // An answer that was given before the page was drawn anew is said now. One that is being said goes on.
        open(said, reply, stood);
    }

    void open(String said, String reply, int at) {
        this.said = said;
        this.reply = reply;
        stood = at;
        Home.Layer l = new Home.Layer();
        l.kind = "mind";
        l.gone = this::quiet;
        l.back = home.getCurrentFocus();
        l.view = new FrameLayout(home);
        l.view.setClickable(true);
        l.view.setClipChildren(false);
        l.view.setElevation(44 * home.u);
        int night = home.look.night & 0xffffff;
        l.view.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xff000000 | night, 0xff000000 | night, 0xe0000000 | night, 0x59000000 | night}));
        l.inside = new FrameLayout(home);
        l.inside.setClipChildren(false);
        orb = new Orb(home, home.own.on("motion", true), true);
        home.put(l.inside, orb, 770, 214, 380, 380);
        answer = home.text(home.bold, 46, home.look.text);
        answer.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        answer.setMaxLines(1);
        answer.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        home.put(l.inside, answer, 160, 590, 1600, 64);
        asked = home.text(home.plain, 26, home.look.soft);
        asked.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        asked.setSingleLine(true);
        asked.setText(said.isEmpty() ? home.say("mind-how") : said);
        home.put(l.inside, asked, 160, 660, 1600, 40);
        type = new EditText(home);
        type.setTypeface(home.plain);
        type.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 30 * home.u);
        type.setTextColor(home.look.text);
        type.setHintTextColor(home.look.soft);
        type.setHint(home.say("mind-type"));
        type.setInputType(InputType.TYPE_CLASS_TEXT);
        type.setImeOptions(EditorInfo.IME_ACTION_SEND | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        type.setPadding(Math.round(30 * home.u), 0, Math.round(30 * home.u), 0);
        type.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        GradientDrawable board = new GradientDrawable();
        board.setColor(home.look.field);
        board.setCornerRadius(home.look.round * home.u);
        board.setStroke(Math.round(3 * home.u), home.look.accent);
        type.setBackground(board);
        type.setVisibility(View.GONE);
        type.setOnEditorActionListener((v, how, key) -> {
            if (key != null && key.getAction() == android.view.KeyEvent.ACTION_UP) return true;
            String words = type.getText().toString().trim();
            done();
            if (!words.isEmpty()) obey(words);
            return true;
        });
        home.put(l.inside, type, 460, 646, 1000, 76);
        List<Tile> t = new ArrayList<>();
        boolean ears = speech.hears();
        if (ears) t.add(chip(home.say("mind-speak"), R.drawable.sound, this::listen));
        t.add(chip(home.say("mind-type"), R.drawable.brush, this::write));
        t.add(ask(home.say(home.look.pale() ? "do-night" : "do-light"), home.look.pale() ? R.drawable.moon : R.drawable.eye));
        List<Home.App> all = home.all;
        if (all.size() > 1) t.add(ask(home.say("do-front", all.get(1).name), R.drawable.move));
        if (all.size() > 2) t.add(ask(home.say("do-hide", all.get(all.size() - 1).name), R.drawable.grid));
        t.add(ask(home.say(home.sleep > 0 ? "do-wake" : "do-sleep"), R.drawable.clock));
        if (!ears) t.add(chip(home.say("control"), R.drawable.sliders, () -> home.leave("control")));
        t.add(ask(home.say("mind-1"), R.drawable.film));
        t.add(ask(home.say("mind-2"), R.drawable.ball));
        t.add(ask(home.say("mind-3"), R.drawable.play));
        for (int i = 0; i < t.size(); i++) {
            Tile one = t.get(i);
            one.dress(home.look, home.u);
            home.put(l.inside, one, 196 + i % 3 * 518, 742 + i / 3 * 92, 492, 76);
            l.tiles.add(one);
        }
        home.show(l, null, 0);
        for (int i = 0; i < t.size(); i++) {
            int mine = i;
            Tile one = t.get(i);
            one.setOnFocusChangeListener((v, on) -> {
                if (!on) return;
                stood = mine;
                FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) v.getLayoutParams();
                float far = (p.leftMargin + p.width / 2f) / home.u - 960;
                orb.animate().translationX(far * 0.11f * home.u).setDuration(420).setInterpolator(Tile.EASE).start();
                orb.wave(1);
            });
        }
        t.get(Math.min(at, t.size() - 1)).requestFocus();
        if (reply.isEmpty()) answer.setText(home.say("mind-ask"));
        else if (fresh) {
            orb.wave(3);
            speak(reply);
        } else {
            answer.setText(reply);
            light(speech.busy() ? letters : Integer.MAX_VALUE);
            if (speech.busy()) orb.does(Orb.SPEAKS);
        }
        if (hears) {
            orb.does(Orb.HEARS);
            answer.setText(home.say("mind-hears"));
        }
    }

    private Tile chip(String name, int sign, Runnable go) {
        Tile t = new Tile(home, name, true, home.u, 26, home.bold, go);
        t.lay(home.u, 492, 76);
        t.line(home.sign(sign), "", home.plain, home.u);
        t.wide(home.u);
        return t;
    }

    private Tile ask(String words, int sign) {
        return chip(words, sign, () -> obey(words));
    }

    /** Each word of the answer comes to light when it is said. The others already have their place. */
    private void speak(String text) {
        fresh = false;
        answer.setText(text);
        light(0);
        orb.does(Orb.SPEAKS);
        speech.speak(text, "ar".equals(home.tongue()) ? "ar" : home.tongue(), home.own.on("mind-voice", true));
    }

    private void light(int letters) {
        String all = answer.getText().toString();
        android.text.SpannableString s = new android.text.SpannableString(all);
        int to = Math.max(0, Math.min(all.length(), letters));
        if (to < all.length()) s.setSpan(new android.text.style.ForegroundColorSpan(home.look.text & 0xffffff | 0x3a000000), to, all.length(), 0);
        answer.setText(s);
    }

    private void write() {
        type.setText("");
        type.setVisibility(View.VISIBLE);
        asked.setVisibility(View.INVISIBLE);
        type.requestFocus();
        home.main.postDelayed(() -> {
            InputMethodManager board = home.getSystemService(InputMethodManager.class);
            if (board != null) board.showSoftInput(type, 0);
        }, 120);
    }

    void done() {
        InputMethodManager board = home.getSystemService(InputMethodManager.class);
        if (board != null) board.hideSoftInputFromWindow(type.getWindowToken(), 0);
        type.setVisibility(View.GONE);
        asked.setVisibility(View.VISIBLE);
        Home.Layer l = home.top();
        if (l != null && "mind".equals(l.kind)) l.tiles.get(0).requestFocus();
    }

    private void tell(String text) {
        reply = text;
        fresh = true;
        if (!shown()) return;
        orb.think(false);
        orb.wave(3);
        speak(text);
    }

    void obey(String words) {
        said = words;
        reply = "";
        quiet();
        asked.setText(words);
        orb.think(true);
        home.main.postDelayed(() -> {
            Home.Layer l = home.top();
            if (home.isDestroyed() || l == null || !"mind".equals(l.kind)) return;
            List<String> names = new ArrayList<>();
            for (Home.App a : home.every) names.add(a.name);
            Wit.Wish w = Wit.of(words, names);
            if (w == null) {
                orb.think(false);
                try {
                    home.studio(new JSONObject().put("mind", true).put("words", words).toString());
                } catch (JSONException impossible) {
                    home.studio("{\"mind\":true}");
                }
                return;
            }
            act(w);
        }, 520);
    }

    private void act(Wit.Wish w) {
        Home.App a = null;
        for (Home.App one : home.every) if (one.name.equals(w.app)) a = one;
        Own own = home.own;
        switch (w.what) {
            case "open" -> {
                if (a != null) home.open(a.id);
            }
            case "hide" -> {
                tell(home.say("said-hide", w.app));
                if (a != null && home.all.contains(a)) home.hide(a);
            }
            case "show" -> {
                tell(home.say("said-show", w.app));
                if (a != null) home.unhide(a);
            }
            case "move" -> {
                tell(home.say("said-front", w.app));
                if (a != null) home.place(a, w.n);
            }
            case "light", "night" -> {
                fresh = true;
                reply = home.say("said-" + w.what);
                own.put("follow", false);
                own.put("auto", false);
                home.choose("look", w.what);
                home.redraw(null);
            }
            case "auto" -> {
                fresh = true;
                reply = home.say("said-auto");
                own.put("follow", false);
                home.choose("auto", true);
                home.redraw(null);
            }
            case "sharp", "motion" -> {
                fresh = true;
                reply = home.say("said-done");
                home.choose(w.what, w.n == 1);
                home.redraw(null);
            }
            case "ticks" -> {
                home.choose("ticks", w.n == 1);
                tell(home.say("said-done"));
            }
            case "clock" -> {
                home.choose("clock", String.valueOf(w.n));
                tell(home.say("said-done"));
                home.tell();
            }
            case "sleep" -> home.rest(Math.min(720, w.n), done -> {
                if (done) tell(w.n > 0 ? home.say("said-sleep", w.n) : home.say("said-wake"));
                else {
                    orb.think(false);
                    home.needHand();
                }
            });
            case "off" -> home.off();
            case "volume" -> {
                android.media.AudioManager sound = home.getSystemService(android.media.AudioManager.class);
                int kind = android.media.AudioManager.STREAM_MUSIC, most = sound == null ? 1 : sound.getStreamMaxVolume(kind);
                if (sound == null || sound.isVolumeFixed()) {
                    orb.think(false);
                    home.note(home.say("refused"));
                    return;
                }
                int now = sound.getStreamVolume(kind), to = w.n == 1000 ? now + Math.max(1, most / 8) : w.n == -1000 ? now - Math.max(1, most / 8) : Math.round(w.n * most / 100f);
                to = Math.max(0, Math.min(most, to));
                sound.setStreamVolume(kind, to, 0);
                tell(home.say("said-volume", to * 100 / most + "%"));
            }
            default -> home.leave(w.what);
        }
    }
}
