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

import com.ahmedelbehiry.glass.Orb;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;

/** The personal assistant of this television, which needs no other app. A short, clear wish is done at once, without the internet. Everything else is thought about with the key that the person gave, and done through the same hands. */
final class Mind {
    private final Home home;
    private Orb orb;
    private TextView answer, asked;
    private EditText type;
    private String said = "", reply = "";
    private int stood;
    private final Speech speech;
    private boolean fresh, hears;
    final Safe safe;
    private final Hands hands;
    private final Brain brain;
    private FrameLayout row;
    private List<String[]> cards = new ArrayList<>();
    /** It is being thought about; the answer has begun to be heard; the wish came from the microphone of the television. */
    private boolean thinks, flows, spoken;
    private final StringBuilder part = new StringBuilder();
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
            if (words.isEmpty()) {
                spoken = false;
                tell(home.say("mind-again"));
            } else {
                obey(words);
                spoken = true;
            }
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
            if (!over) return;
            orb.does(Orb.REST);
            home.main.post(Mind.this::then);
        }
    };

    Mind(Home home) {
        this.home = home;
        speech = new Speech(home, told);
        safe = new Safe(home);
        hands = new Hands(home, this::lay);
        brain = new Brain(Safe.mock(home, "host"), home.main::post, answers);
    }

    /* ---- what is thought about ---- */

    private final Brain.Told answers = new Brain.Told() {
        @Override
        public void says(String more) {
            part.append(more);
            if (!flows) return;
            reply = part.toString();
            speech.flow(more, null, 0);
        }

        @Override
        public void sound(byte[] pcm, int rate) {
            if (flows) {
                speech.flow(null, pcm, rate);
                return;
            }
            flows = true;
            thinks = false;
            reply = part.toString();
            letters = 0;
            speech.flow(reply, pcm, rate);
            if (!shown()) return;
            orb.think(false);
            orb.does(Orb.SPEAKS);
            light(0);
        }

        @Override
        public void wants(String tool, JSONObject with, java.util.function.Consumer<JSONObject> back) {
            if ("search_web".equals(tool)) brain.search(safe.key(), with.optString("question"), back);
            else hands.run(tool, with, back);
        }

        @Override
        public void done(boolean aloud) {
            thinks = false;
            if (flows) {
                reply = part.toString().trim();
                speech.whole();
            } else if (part.toString().trim().isEmpty()) {
                if (hands.after == null) tell(home.say("said-done"));
                else then();
            } else tell(part.toString().trim());
        }

        @Override
        public void fails(String why) {
            thinks = false;
            spoken = false;
            tell(home.say("fail-" + ("none".equals(why) ? "service" : why)));
        }
    };

    private Brain.Setup setup() {
        Brain.Setup s = new Brain.Setup();
        Own own = home.own;
        s.key = safe.key();
        s.voice = own.text("mind-who", Speech.VOICES[0]);
        s.aloud = own.on("mind-voice", true);
        s.rules = Hands.rules(Speech.man(own), home.diary.list("facts"), Calendar.getInstance().get(Calendar.YEAR));
        s.tools = Hands.tools();
        return s;
    }

    /** The answer was heard. Now comes what leaves this page, or the next thing that the person says. */
    private void then() {
        Runnable go = hands.after;
        hands.after = null;
        if (go != null) {
            spoken = false;
            go.run();
            return;
        }
        boolean on = spoken && shown() && !thinks && reply.matches("(?s).*[?؟]\\s*");
        spoken = false;
        if (on) listen();
    }

    private void lay(List<String[]> cards) {
        this.cards = cards;
        if (shown()) lay();
    }

    private void lay() {
        row.removeAllViews();
        int n = Math.min(5, cards.size());
        asked.setVisibility(types() ? View.INVISIBLE : View.VISIBLE);
        if (n == 0) return;
        float w = Math.min(360, (1528 - 16f * (n - 1)) / n), start = 960 - (w * n + 16 * (n - 1)) / 2;
        for (int i = 0; i < n; i++) {
            FrameLayout c = new FrameLayout(home);
            GradientDrawable d = new GradientDrawable();
            d.setColor(home.look.field);
            d.setCornerRadius(22 * home.u);
            d.setStroke(Math.max(1, Math.round(1.5f * home.u)), home.look.line());
            c.setBackground(d);
            String small = cards.get(i)[1];
            TextView big = home.text(home.bold, 29, home.look.text), low = home.text(home.plain, 21, home.look.soft);
            for (TextView t : new TextView[]{big, low}) {
                t.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
                t.setEllipsize(android.text.TextUtils.TruncateAt.END);
            }
            big.setText(cards.get(i)[0]);
            big.setMaxLines(small.isEmpty() ? 2 : 1);
            low.setText(small);
            low.setMaxLines(2);
            home.put(row, c, start + i * (w + 16), 0, w, 122);
            c.addView(big, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));
            c.addView(low, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));
            ((FrameLayout.LayoutParams) big.getLayoutParams()).topMargin = Math.round((small.contains("\n") ? 12 : 24) * home.u);
            ((FrameLayout.LayoutParams) low.getLayoutParams()).topMargin = Math.round((small.contains("\n") ? 56 : 68) * home.u);
            c.setPadding(Math.round(14 * home.u), 0, Math.round(14 * home.u), 0);
            if (!home.own.on("motion", true)) continue;
            c.setAlpha(0);
            c.setTranslationY(18 * home.u);
            c.animate().alpha(1).translationY(0).setStartDelay(i * 45L).setDuration(260).setInterpolator(Tile.EASE).start();
        }
    }

    boolean shown() {
        Home.Layer l = home.top();
        return l != null && "mind".equals(l.kind) && orb != null;
    }

    /** It stops hearing and speaking, since nobody looks any more. */
    void quiet() {
        if (stays) return;
        hears = false;
        thinks = false;
        flows = false;
        hands.after = null;
        brain.drop();
        speech.deaf();
        speech.hush();
    }

    /** The page is closed. No line to the outside stays open behind it. */
    private void gone() {
        if (stays) return;
        quiet();
        brain.close();
    }

    void end() {
        brain.end();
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
        if (!stays) cards = new ArrayList<>();
        Home.Layer l = new Home.Layer();
        l.kind = "mind";
        l.gone = this::gone;
        l.back = home.getCurrentFocus();
        l.view = new FrameLayout(home);
        l.view.setClickable(true);
        l.view.setClipChildren(false);
        l.view.setElevation(44 * home.u);
        int night = home.look.night & 0xffffff;
        l.view.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xf5000000 | night, 0xf2000000 | night, 0xe8000000 | night, 0xdc000000 | night}));
        l.inside = new FrameLayout(home);
        l.inside.setClipChildren(false);
        orb = new Orb(home, home.own.on("motion", true), true);
        orb.dye(home.look.accent, home.look.two, home.look.pale());
        home.put(l.inside, orb, 725, 6, 470, 470);
        answer = home.text(home.bold, 40, home.look.text);
        answer.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        // Three lines are seen. A longer answer goes up as it is said.
        answer.setLineSpacing(0, 1.16f);
        answer.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        home.put(l.inside, answer, 210, 520, 1500, 176);
        asked = home.text(home.plain, 26, home.look.soft);
        asked.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        asked.setSingleLine(true);
        asked.setText(said.isEmpty() ? home.say("mind-how") : said);
        home.put(l.inside, asked, 160, 472, 1600, 40);
        row = new FrameLayout(home);
        row.setClipChildren(false);
        home.put(l.inside, row, 0, 702, 1920, 122);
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
        board.setCornerRadius(38 * home.u);
        board.setStroke(Math.round(3 * home.u), home.look.gold);
        type.setBackground(board);
        type.setVisibility(View.GONE);
        type.setOnEditorActionListener((v, how, key) -> {
            if (key != null && key.getAction() == android.view.KeyEvent.ACTION_UP) return true;
            String words = type.getText().toString().trim();
            done();
            if (!words.isEmpty()) obey(words);
            return true;
        });
        home.put(l.inside, type, 460, 440, 1000, 76);
        List<Tile> t = new ArrayList<>();
        boolean ears = speech.hears();
        if (ears) t.add(chip(home.say("mind-speak"), R.drawable.sound, this::listen));
        t.add(chip(home.say("mind-type"), R.drawable.brush, this::write));
        t.add(ask(home.say(home.look.pale() ? "do-night" : "do-light"), home.look.pale() ? R.drawable.moon : R.drawable.eye));
        t.add(ask(home.say("do-weather"), R.drawable.globe));
        t.add(ask(home.say("mind-2"), R.drawable.ball));
        if (!ears) t.add(ask(home.say(home.sleep > 0 ? "do-wake" : "do-sleep"), R.drawable.clock));
        if (safe.has()) t.add(ask(home.say("mind-1"), R.drawable.film));
        else t.add(chip(home.say("key-add"), R.drawable.key, () -> {
            home.shutAll();
            home.keys();
        }));
        for (int i = 0; i < t.size(); i++) {
            Tile one = t.get(i);
            one.dress(home.look, home.u);
            home.put(l.inside, one, 196 + i % 3 * 518, 846 + i / 3 * 92, 492, 76);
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
        lay();
        if (thinks) orb.think(true);
        else if (reply.isEmpty()) answer.setText(home.say("mind-ask"));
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
        if (safe.has()) brain.ready(setup());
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
        // An Arabic voice reads no English, and the other way round.
        String tongue = text.matches("(?s).*[\\u0621-\\u064a].*") ? "ar" : "ar".equals(home.tongue()) ? "en" : home.tongue();
        speech.speak(text, tongue, Speech.man(home.own), home.own.on("mind-voice", true));
    }

    private void light(int letters) {
        String all = flows ? reply : answer.getText().toString();
        android.text.SpannableString s = new android.text.SpannableString(all);
        int to = Math.max(0, Math.min(all.length(), letters));
        if (to < all.length()) s.setSpan(new android.text.style.ForegroundColorSpan(home.look.text & 0xffffff | 0x3a000000), to, all.length(), 0);
        answer.setText(s);
        android.text.Layout lines = answer.getLayout();
        if (lines == null) return;
        int last = Math.max(0, lines.getLineCount() - 3), at = lines.getLineForOffset(Math.max(0, Math.min(all.length(), to) - 1));
        answer.scrollTo(0, lines.getLineTop(Math.max(0, Math.min(last, at - 1))));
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
        thinks = false;
        flows = false;
        fresh = true;
        if (!shown()) return;
        orb.think(false);
        orb.wave(3);
        speak(text);
    }

    void obey(String words) {
        quiet();
        said = words;
        reply = "";
        part.setLength(0);
        spoken = false;
        cards = new ArrayList<>();
        if (!shown()) return;
        lay();
        asked.setText(words);
        answer.setText("");
        thinks = true;
        orb.think(true);
        List<String> names = new ArrayList<>();
        for (Home.App a : home.every) names.add(a.name);
        boolean key = safe.has();
        Wit.Wish w = key && Wit.many(words) ? null : Wit.of(words, names);
        if (w == null && key) {
            brain.ask(setup(), words, hands.now());
            return;
        }
        home.main.postDelayed(() -> {
            if (home.isDestroyed() || !shown() || !said.equals(words)) return;
            if (w == null) tell(home.say("key-need"));
            else act(w);
        }, 420);
    }

    /** Asks for the city when neither the person nor the clock has told it, and then goes on. */
    private void sky(boolean weather, String named) {
        if (named.isEmpty() && hands.city().isEmpty()) {
            String words = said;
            tell(home.say("city-ask"));
            home.write(home.say("city"), "", false, c -> {
                if (c.isEmpty()) return;
                home.choose("city", c);
                obey(words);
            });
            return;
        }
        hands.sky(weather, named, r -> {
            if (!thinks) return;
            JSONObject now = r.optJSONObject("now");
            if (!r.optBoolean("ok")) tell(home.say("sky-none"));
            else if (now == null) tell(home.say("said-prayers", r.optString("city")));
            else tell(home.say("said-weather", r.optString("city"), Math.round(now.optDouble("temperature")), home.say("sky-" + now.optString("sky"))));
        });
    }

    private void act(Wit.Wish w) {
        Home.App a = null;
        for (Home.App one : home.every) if (one.name.equals(w.app)) a = one;
        Own own = home.own;
        if (w.what.matches("hide|show|move|light|night|auto|sharp|motion|ticks|clock") && hands.shut()) {
            tell(home.say("mind-shut"));
            return;
        }
        try {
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
                    own.put("follow", false);
                    own.put("auto", false);
                    home.choose("look", w.what);
                    anew(home.say("said-" + w.what));
                }
                case "auto" -> {
                    own.put("follow", false);
                    home.choose("auto", true);
                    anew(home.say("said-auto"));
                }
                case "sharp", "motion" -> {
                    home.choose(w.what, w.n == 1);
                    anew(home.say("said-done"));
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
                        thinks = false;
                        orb.think(false);
                        home.needHand();
                    }
                });
                case "off" -> home.off();
                case "volume" -> {
                    JSONObject r = hands.volume(w.n == 1000 ? "up" : w.n == -1000 ? "down" : "set", w.n);
                    tell(r.optBoolean("ok") ? home.say("said-volume", r.optInt("volume") + "%") : home.say("mind-remote"));
                }
                case "time" -> tell(home.time(new Date(), true));
                case "weather" -> sky(true, w.app);
                case "prayers" -> sky(false, w.app);
                case "matches" -> tell(home.say(hands.matches().optBoolean("ok") ? "games" : "no-games"));
                case "pause" -> {
                    hands.media("pause");
                    tell(home.say("said-done"));
                }
                case "tube" -> hands.run("watch", new JSONObject().put("what", w.app).put("where", "youtube"), r -> {
                    if (r.optBoolean("ok")) then();
                    else tell(home.say("no-tube"));
                });
                case "remind" -> {
                    JSONObject r = hands.remind(new JSONObject().put("do", "add").put("minutes", w.n).put("text", w.app));
                    tell(home.say(r.optBoolean("ok") ? "said-remind" : "refused-remind", home.time(new Date(System.currentTimeMillis() + w.n * 60000L), true)));
                }
                case "reminders" -> {
                    JSONArray all = home.diary.list("reminders");
                    hands.showReminders();
                    tell(home.say(all.length() > 0 ? "reminders" : "no-reminders"));
                }
                default -> home.leave(w.what);
            }
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** The whole page is drawn in another way, and the answer is said on the new one. */
    private void anew(String text) {
        thinks = false;
        fresh = true;
        reply = text;
        home.redraw(null);
    }
}
