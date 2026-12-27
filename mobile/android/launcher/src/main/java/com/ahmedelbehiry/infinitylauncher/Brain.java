package com.ahmedelbehiry.infinitylauncher;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The thinking of the assistant: a talk with Gemini on the person's own key. While the answer is wanted aloud it is an open line that speaks by itself; otherwise, or when that line is refused, it is one written question after the other. What it wants done on this television it asks for by name. */
final class Brain {
    /** Everything is told on the main line. */
    interface Told {
        /** One more piece of the answer. */
        void says(String part);

        void sound(byte[] pcm, int rate);

        /** Something is to be done; `back` takes what came of it. */
        void wants(String tool, JSONObject with, java.util.function.Consumer<JSONObject> back);

        /** The answer is whole. `aloud` when its sound came with it. */
        void done(boolean aloud);

        /** denied, limit, credit, offline, none, or service. */
        void fails(String why);
    }

    static final String HOST = "https://generativelanguage.googleapis.com";
    private static final int TURNS = 8;
    private final String host;
    private final java.util.concurrent.Executor main;
    private final Told told;
    private final ExecutorService work = Executors.newCachedThreadPool();
    /** What was said lately, so that the next question may lean on it. */
    private final ArrayDeque<String[]> past = new ArrayDeque<>();
    private JSONArray names;
    private String named = "";
    private Line line;
    private volatile int turn;
    private long hoarse;

    Brain(String host, java.util.concurrent.Executor main, Told told) {
        this.host = host.isEmpty() ? HOST : host;
        this.main = main;
        this.told = told;
    }

    static final class No extends IOException {
        final String why;

        No(String why) {
            super(why);
            this.why = why;
        }
    }

    /** What the service means by a refusal. */
    static String reason(int status, String said) {
        if (Pattern.compile("API_KEY_INVALID|API key not valid|PERMISSION_DENIED|permission denied|unauthenticated", Pattern.CASE_INSENSITIVE).matcher(said).find() || status == 401 || status == 403) return "denied";
        if (status == 402 || Pattern.compile("credit|billing", Pattern.CASE_INSENSITIVE).matcher(said).find() && status != 429) return "credit";
        return status == 429 || status == 1013 || Pattern.compile("quota|exhausted|rate limit|too many", Pattern.CASE_INSENSITIVE).matcher(said).find() ? "limit" : "service";
    }

    /* ---- which model ---- */

    private static double version(String id) {
        Matcher m = Pattern.compile("\\d+(?:\\.\\d+)?").matcher(id);
        return m.find() ? Double.parseDouble(m.group()) : 0;
    }

    private static String newest(List<String> of, String like) {
        String best = "";
        for (String id : of) if (Pattern.compile(like).matcher(id).find() && (best.isEmpty() || version(id) > version(best) || version(id) == version(best) && id.length() < best.length())) best = id;
        return best;
    }

    /** The newest that converses; those for translation, for writing down or for one language only are left out. */
    static String speaker(List<String> ids) {
        List<String> fit = new ArrayList<>();
        for (String id : ids) if (id.matches(".*(live|native-audio).*") && !id.matches(".*(duplex|translate|transcribe|thinking).*")) fit.add(id);
        for (String like : new String[]{"^gemini-live-\\d", "^gemini-[\\d.]+-live$", "live", "native-audio"}) if (!newest(fit, like).isEmpty()) return newest(fit, like);
        return "";
    }

    /** The quick one first, and behind it the small one, which has an allowance of its own. */
    static List<String> writers(List<String> ids) {
        List<String> fit = new ArrayList<>(), out = new ArrayList<>();
        for (String id : ids) if (id.startsWith("gemini-") && !id.matches(".*(image|tts|live|audio|embed|custom|robot|computer).*")) fit.add(id);
        for (String like : new String[]{"flash(?!-lite)", "flash-lite"}) if (!newest(fit, like).isEmpty()) out.add(newest(fit, like));
        if (out.isEmpty() && !fit.isEmpty()) out.add(newest(fit, "."));
        return out;
    }

    private synchronized List<String> models(String key, String can) throws IOException, JSONException {
        if (names == null || !named.equals(key)) {
            names = new JSONObject(call(key, "/v1beta/models?pageSize=1000", null)).optJSONArray("models");
            named = key;
        }
        List<String> out = new ArrayList<>();
        for (int i = 0; names != null && i < names.length(); i++) {
            JSONObject m = names.getJSONObject(i);
            if (String.valueOf(m.optJSONArray("supportedGenerationMethods")).contains('"' + can + '"')) out.add(m.optString("name").replaceFirst("^models/", ""));
        }
        return out;
    }

    private String call(String key, String path, JSONObject ask) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(host + path).openConnection();
        try {
            c.setConnectTimeout(12000);
            c.setReadTimeout(45000);
            c.setRequestProperty("x-goog-api-key", key);
            if (ask != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.getOutputStream().write(ask.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = c.getResponseCode();
            String all;
            try (InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream()) {
                ByteArrayOutputStream got = new ByteArrayOutputStream();
                byte[] part = new byte[16384];
                for (int n; in != null && got.size() < 8 << 20 && (n = in.read(part)) > 0; ) got.write(part, 0, n);
                all = new String(got.toByteArray(), StandardCharsets.UTF_8);
            }
            if (status >= 400) throw new No(status == 400 && !"denied".equals(reason(status, all)) ? "bad" : reason(status, all));
            return all;
        } finally {
            c.disconnect();
        }
    }

    /* ---- one question ---- */

    /** What the assistant is told of itself, and what it may do. */
    static final class Setup {
        String key = "", rules = "", voice = "Leda";
        JSONArray tools = new JSONArray();
        boolean aloud;
    }

    /** Opens the line before the first word, so that the answer comes at once. */
    void ready(Setup how) {
        if (!how.aloud || !how.key.matches("[\\w.-]{20,300}") || System.currentTimeMillis() < hoarse || line != null) return;
        line = new Line(how);
    }

    /** `now` is how things stand on the television at this moment. */
    void ask(Setup how, String words, String now) {
        turn++;
        String whole = "[now] " + now + "\n" + words;
        if (how.aloud && System.currentTimeMillis() >= hoarse) {
            ready(how);
            if (line != null) {
                line.ask(words, whole);
                return;
            }
        }
        write(how, words, whole);
    }

    /** Whatever is still on its way is not wanted any more. */
    void drop() {
        turn++;
        if (line != null) line.drop();
    }

    void close() {
        turn++;
        Line l = line;
        line = null;
        if (l != null) l.end();
    }

    void end() {
        close();
        work.shutdownNow();
    }

    void forget() {
        synchronized (past) {
            past.clear();
        }
        close();
    }

    private void keep(String person, String self) {
        synchronized (past) {
            if (!person.isEmpty()) past.add(new String[]{"user", person});
            if (!self.trim().isEmpty()) past.add(new String[]{"model", self.trim()});
            while (past.size() > 14) past.poll();
            while (!past.isEmpty() && !"user".equals(past.peek()[0])) past.poll();
        }
    }

    private static JSONObject text(String role, String text) throws JSONException {
        return new JSONObject().put("role", role).put("parts", new JSONArray().put(new JSONObject().put("text", text)));
    }

    private void write(Setup how, String words, String whole) {
        int mine = turn;
        work.execute(() -> {
            try {
                JSONArray talk = new JSONArray();
                synchronized (past) {
                    for (String[] p : past) talk.put(text(p[0], p[1]));
                }
                talk.put(text("user", whole));
                StringBuilder said = new StringBuilder();
                for (int i = 0; i < TURNS && mine == turn; i++) {
                    JSONObject got = think(how, talk, how.tools);
                    JSONObject one = got.optJSONArray("candidates") == null ? null : got.getJSONArray("candidates").optJSONObject(0);
                    JSONObject content = one == null ? null : one.optJSONObject("content");
                    JSONArray parts = content == null ? null : content.optJSONArray("parts"), back = new JSONArray();
                    if (parts == null) break;
                    for (int k = 0; k < parts.length(); k++) {
                        JSONObject p = parts.getJSONObject(k), f = p.optJSONObject("functionCall");
                        if (f != null) {
                            JSONObject r = new JSONObject().put("name", f.optString("name")).put("response", act(f.optString("name"), f.optJSONObject("args"), mine));
                            if (f.has("id")) r.put("id", f.get("id"));
                            back.put(new JSONObject().put("functionResponse", r));
                        } else if (!p.optBoolean("thought") && !p.optString("text").trim().isEmpty()) {
                            String t = p.getString("text").replaceAll("[*_#`]+", "").trim();
                            if (said.length() > 0) t = " " + t;
                            said.append(t);
                            String part = t;
                            main.execute(() -> {
                                if (mine == turn) told.says(part);
                            });
                        }
                    }
                    if (back.length() == 0) break;
                    // The service wants its own words back as they were, with the marks that it put on them.
                    talk.put(content.put("role", "model")).put(new JSONObject().put("role", "user").put("parts", back));
                }
                keep(words, said.toString());
                main.execute(() -> {
                    if (mine == turn) told.done(false);
                });
            } catch (No refused) {
                lost(mine, refused.why);
            } catch (IOException gone) {
                lost(mine, "offline");
            } catch (JSONException | RuntimeException broken) {
                lost(mine, "service");
            }
        });
    }

    private void lost(int mine, String why) {
        main.execute(() -> {
            if (mine == turn) told.fails("bad".equals(why) ? "service" : why);
        });
    }

    private JSONObject think(Setup how, JSONArray talk, JSONArray tools) throws IOException, JSONException {
        List<String> all = writers(models(how.key, "generateContent"));
        if (all.isEmpty()) throw new No("none");
        No last = null;
        for (String model : all) for (boolean brief : new boolean[]{true, false}) {
            JSONObject config = new JSONObject().put("maxOutputTokens", 4000);
            if (brief) config.put("thinkingConfig", new JSONObject().put("thinkingLevel", "LOW"));
            JSONObject ask = new JSONObject().put("contents", talk).put("generationConfig", config).put("tools", tools);
            if (!how.rules.isEmpty()) ask.put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", how.rules))));
            try {
                return new JSONObject(call(how.key, "/v1beta/models/" + model + ":generateContent", ask));
            } catch (No refused) {
                last = refused;
                // An older one knows no levels of thinking. One whose allowance is used up is followed by the next.
                if ("bad".equals(refused.why) && brief) continue;
                if ("limit".equals(refused.why) || "service".equals(refused.why) || "bad".equals(refused.why)) break;
                throw refused;
            }
        }
        throw last;
    }

    /** One question to the internet, through Google's own search. */
    void search(String key, String question, java.util.function.Consumer<JSONObject> back) {
        work.execute(() -> {
            JSONObject out = new JSONObject();
            try {
                Setup how = new Setup();
                how.key = key;
                JSONObject got = think(how, new JSONArray().put(text("user", question + "\nAnswer with the facts alone, in at most five short sentences.")), new JSONArray().put(new JSONObject().put("google_search", new JSONObject())));
                StringBuilder said = new StringBuilder();
                JSONArray parts = got.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts");
                for (int i = 0; i < parts.length(); i++) if (!parts.getJSONObject(i).optBoolean("thought")) said.append(parts.getJSONObject(i).optString("text"));
                out.put("ok", said.length() > 0).put("found", said.toString());
            } catch (IOException | JSONException | RuntimeException none) {
                try {
                    out.put("ok", false).put("error", "The search is not available now. Say what you know yourself, and that it may not be the latest.");
                } catch (JSONException impossible) {
                    throw new IllegalStateException(impossible);
                }
            }
            main.execute(() -> back.accept(out));
        });
    }

    private JSONObject act(String tool, JSONObject with, int mine) throws JSONException {
        JSONObject[] got = {null};
        Object wait = new Object();
        main.execute(() -> {
            if (mine != turn) {
                synchronized (wait) {
                    got[0] = new JSONObject();
                    wait.notifyAll();
                }
                return;
            }
            told.wants(tool, with == null ? new JSONObject() : with, r -> {
                synchronized (wait) {
                    got[0] = r;
                    wait.notifyAll();
                }
            });
        });
        long end = System.nanoTime() + 60_000_000_000L;
        synchronized (wait) {
            while (got[0] == null && System.nanoTime() < end && mine == turn) try {
                wait.wait(1000);
            } catch (InterruptedException over) {
                Thread.currentThread().interrupt();
                break;
            }
            return got[0] == null ? new JSONObject().put("ok", false).put("error", "It took too long.") : got[0];
        }
    }

    /* ---- the open line ---- */

    private final class Line {
        private final Setup how;
        /** One after the other, or two words change places on the way. */
        private final ExecutorService out = Executors.newSingleThreadExecutor();
        private volatile Pipe pipe;
        private volatile boolean open, over;
        private String asked = "", whole = "";
        private boolean waits, dropping, heard, acted;
        private int mine;
        private final StringBuilder said = new StringBuilder();

        Line(Setup how) {
            this.how = how;
            work.execute(this::run);
        }

        private void run() {
            String why = "service";
            try {
                String model = speaker(models(how.key, "bidiGenerateContent"));
                if (model.isEmpty()) throw new No("none");
                Pipe p = new Pipe(URI.create(host.replaceFirst("^http", "ws") + "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"), "x-goog-api-key", how.key);
                pipe = p;
                if (over) {
                    p.close();
                    return;
                }
                StringBuilder before = new StringBuilder();
                synchronized (past) {
                    for (String[] one : past) before.append("user".equals(one[0]) ? "\nPerson: " : "\nYou: ").append(one[1].substring(0, Math.min(300, one[1].length())));
                }
                String rules = how.rules + (before.length() > 0 ? "\nThe conversation so far, for context only:" + before : "");
                p.send(new JSONObject().put("setup", new JSONObject().put("model", "models/" + model)
                        .put("generationConfig", new JSONObject().put("responseModalities", new JSONArray().put("AUDIO")).put("speechConfig", new JSONObject().put("voiceConfig", new JSONObject().put("prebuiltVoiceConfig", new JSONObject().put("voiceName", how.voice)))))
                        .put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", rules))))
                        .put("tools", how.tools).put("outputAudioTranscription", new JSONObject()).put("contextWindowCompression", new JSONObject().put("slidingWindow", new JSONObject()))).toString());
                for (String m; (m = p.read()) != null; ) {
                    JSONObject x = new JSONObject(m);
                    main.execute(() -> {
                        if (!over) read(x);
                    });
                }
                why = reason(p.code, p.why);
                if (p.code == 1000 || p.code == 1001) why = "gone";
            } catch (No refused) {
                why = refused.why;
            } catch (IOException broken) {
                Matcher m = Pattern.compile("door (\\d+)").matcher(String.valueOf(broken.getMessage()));
                why = m.find() ? reason(Integer.parseInt(m.group(1)), "") : open ? "gone" : "offline";
            } catch (JSONException | RuntimeException broken) {
                why = "service";
            }
            Pipe p = pipe;
            if (p != null) p.close();
            out.shutdown();
            String reason = why;
            main.execute(() -> ends(reason));
        }

        /** An idle line that ends is no news. One that breaks before the answer began hands the question on to the written way. */
        private void ends(String why) {
            if (over) return;
            over = true;
            if (line == this) line = null;
            if ("limit".equals(why) || "credit".equals(why)) hoarse = System.currentTimeMillis() + 600000;
            else if ("none".equals(why) || "service".equals(why)) hoarse = System.currentTimeMillis() + 60000;
            if (!waits || mine != turn) return;
            waits = false;
            if (heard) {
                keep(asked, said.toString());
                told.done(true);
            } else if ("denied".equals(why) || "offline".equals(why)) told.fails(why);
            else write(how, asked, whole);
        }

        void ask(String words, String whole) {
            // What was still being answered is cut.
            if (waits) dropping = true;
            asked = words;
            this.whole = whole;
            mine = turn;
            waits = true;
            heard = false;
            acted = false;
            said.setLength(0);
            if (open) say(whole);
        }

        void drop() {
            if (waits) dropping = true;
            waits = false;
        }

        private void send(JSONObject x) {
            Pipe p = pipe;
            String text = x.toString();
            if (!over) out.execute(() -> {
                try {
                    p.send(text);
                } catch (IOException broken) {
                    // Whoever reads hears of it too.
                    p.close();
                }
            });
        }

        private void say(String text) {
            try {
                send(new JSONObject().put("realtimeInput", new JSONObject().put("text", text)));
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
        }

        private void read(JSONObject x) {
            if (x.has("setupComplete")) {
                open = true;
                if (waits) say(whole);
                return;
            }
            JSONObject c = x.optJSONObject("serverContent");
            if (c != null) {
                if (c.optBoolean("interrupted")) dropping = false;
                boolean wanted = waits && !dropping && mine == turn;
                JSONObject t = c.optJSONObject("outputTranscription"), of = c.optJSONObject("modelTurn");
                if (wanted && t != null && !t.optString("text").isEmpty()) {
                    heard = true;
                    said.append(t.optString("text"));
                    told.says(t.optString("text"));
                }
                JSONArray parts = of == null ? null : of.optJSONArray("parts");
                for (int i = 0; wanted && parts != null && i < parts.length(); i++) {
                    JSONObject d = parts.optJSONObject(i) == null ? null : parts.optJSONObject(i).optJSONObject("inlineData");
                    if (d == null || !d.optString("mimeType").startsWith("audio/pcm")) continue;
                    heard = true;
                    Matcher m = Pattern.compile("rate=(\\d+)").matcher(d.optString("mimeType"));
                    told.sound(Base64.getDecoder().decode(d.optString("data")), m.find() ? Integer.parseInt(m.group(1)) : 24000);
                }
                if (c.optBoolean("turnComplete")) {
                    if (dropping) dropping = false;
                    else if (wanted && (heard || acted)) {
                        waits = false;
                        keep(asked, said.toString());
                        told.done(true);
                    }
                }
            }
            JSONObject wish = x.optJSONObject("toolCall");
            JSONArray calls = wish == null ? null : wish.optJSONArray("functionCalls");
            for (int i = 0; calls != null && i < calls.length(); i++) {
                JSONObject f = calls.optJSONObject(i);
                if (f == null) continue;
                String id = f.optString("id"), name = f.optString("name");
                if (!waits || dropping || mine != turn) {
                    answer(id, name, no("The person spoke before this was done, so it was not done."));
                    continue;
                }
                acted = true;
                told.wants(name, f.optJSONObject("args") == null ? new JSONObject() : f.optJSONObject("args"), r -> answer(id, name, r));
            }
        }

        private void answer(String id, String name, JSONObject r) {
            if (over || !open) return;
            try {
                send(new JSONObject().put("toolResponse", new JSONObject().put("functionResponses", new JSONArray().put(new JSONObject().put("id", id).put("name", name).put("response", r)))));
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
        }

        void end() {
            over = true;
            Pipe p = pipe;
            if (p != null) work.execute(p::close);
        }
    }

    static JSONObject no(String why) {
        try {
            return new JSONObject().put("ok", false).put("error", why);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
