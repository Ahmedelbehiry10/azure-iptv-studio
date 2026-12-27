package com.ahmedelbehiry.infinitylauncher;

import com.ahmedelbehiry.voice.Throat;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** The ears and the voice of this screen, where the television has them. It tells how loud each moment is, so that the ball moves with the speech itself. */
final class Speech {
    interface Told {
        /** The words so far. At the end, `whole` is true and they may be empty. */
        void heard(String words, boolean whole);

        /** From nothing to one: of the person, or of the assistant. */
        void loud(float much);

        /** How many letters of the answer were said by now. */
        void said(int letters, boolean over);
    }

    private static final int PART = 40;
    private final Activity app;
    private final Told told;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer ears;
    private String last = "";
    private TextToSpeech mouth;
    private Throat throat;
    private boolean ready, failed;
    private Runnable first;
    private int serial;
    private boolean busy;
    /** How loud each small part of the answer is. It is made faster than it is heard. */
    private final List<Float> parts = new ArrayList<>();
    private int rate = 22050, wide = 2;
    private double sum;
    private int count;

    Speech(Activity app, Told told) {
        this.app = app;
        this.told = told;
    }

    /** Whether the person chose one of the two voices of men. */
    static boolean man(Own own) {
        return own.text("mind-who", VOICES[0]).matches("Charon|Orus");
    }

    static final String[] VOICES = {"Leda", "Aoede", "Charon", "Orus"};

    boolean hears() {
        return app.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE) && SpeechRecognizer.isRecognitionAvailable(app);
    }

    void listen(String tongue) {
        deaf();
        last = "";
        SpeechRecognizer mine = ears = SpeechRecognizer.createSpeechRecognizer(app);
        ears.setRecognitionListener(new RecognitionListener() {
            private void end(String words) {
                if (ears != mine) return;
                deaf();
                told.heard(words, true);
            }

            @Override
            public void onResults(Bundle from) {
                String w = best(from);
                end(w.isEmpty() ? last : w);
            }

            @Override
            public void onPartialResults(Bundle from) {
                String w = best(from);
                if (w.isEmpty() || ears != mine) return;
                last = w;
                told.heard(w, false);
            }

            @Override
            public void onError(int code) {
                end(last);
            }

            @Override
            public void onRmsChanged(float level) {
                if (ears == mine) told.loud(Math.max(0, Math.min(1, (level + 2) / 12)));
            }

            @Override
            public void onReadyForSpeech(Bundle how) {
            }

            @Override
            public void onBeginningOfSpeech() {
            }

            @Override
            public void onBufferReceived(byte[] part) {
            }

            @Override
            public void onEndOfSpeech() {
            }

            @Override
            public void onEvent(int kind, Bundle with) {
            }
        });
        ears.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, tongue).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, app.getPackageName()));
    }

    private static String best(Bundle from) {
        ArrayList<String> all = from == null ? null : from.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() || all.get(0) == null ? "" : all.get(0).trim();
    }

    void deaf() {
        SpeechRecognizer had = ears;
        ears = null;
        if (had == null) return;
        had.cancel();
        had.destroy();
    }

    /** Says it, or goes through its words in silence where there is no such voice or the person wants none. */
    void speak(String text, String tongue, boolean man, boolean aloud) {
        hush();
        busy = true;
        int mine = ++serial;
        if (!aloud || failed) {
            mime(text, mine);
            return;
        }
        Runnable go = () -> {
            if (mine != serial) return;
            int can = ready ? mouth.setLanguage(Locale.forLanguageTag(tongue)) : TextToSpeech.LANG_NOT_SUPPORTED;
            if (can < 0) {
                mime(text, mine);
                return;
            }
            throat.pick(tongue, man, () -> {
                if (mine == serial && mouth.speak(text, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(mine)) != TextToSpeech.SUCCESS) mime(text, mine);
            });
        };
        if (mouth != null) {
            if (ready) go.run();
            else first = go;
            return;
        }
        first = go;
        mouth = new TextToSpeech(app, status -> main.post(() -> {
            if (mouth == null) return;
            ready = status == TextToSpeech.SUCCESS;
            failed = !ready;
            throat = new Throat(mouth, app.getSharedPreferences("Throat", Activity.MODE_PRIVATE), app.getCacheDir());
            if (ready) mouth.setOnUtteranceProgressListener(voice);
            Runnable now = first;
            first = null;
            if (now != null) now.run();
        }));
    }

    private final UtteranceProgressListener voice = new UtteranceProgressListener() {
        private boolean of(String id) {
            return id.equals(String.valueOf(serial));
        }

        @Override
        public void onBeginSynthesis(String id, int hertz, int format, int channels) {
            if (throat.begins(id, hertz, format, channels)) return;
            synchronized (parts) {
                parts.clear();
                sum = 0;
                count = 0;
                rate = Math.max(8000, hertz) * Math.max(1, channels);
                wide = format == AudioFormat.ENCODING_PCM_16BIT ? 2 : 0;
            }
        }

        @Override
        public void onAudioAvailable(String id, byte[] sound) {
            if (throat.sounds(id, sound)) return;
            synchronized (parts) {
                if (wide != 2) return;
                for (int i = 0; i + 1 < sound.length; i += 2) {
                    int v = (short) (sound[i] & 0xff | sound[i + 1] << 8);
                    sum += (double) v * v;
                    if (++count < rate * PART / 1000) continue;
                    parts.add((float) Math.min(1, Math.sqrt(sum / count) / 6500));
                    sum = 0;
                    count = 0;
                }
            }
        }

        @Override
        public void onStart(String id) {
            main.post(() -> {
                if (of(id)) beat(serial, SystemClock.uptimeMillis());
            });
        }

        @Override
        public void onRangeStart(String id, int start, int end, int frame) {
            main.post(() -> {
                if (!of(id)) return;
                told.said(end, false);
                if (wide != 2) told.loud(0.7f);
            });
        }

        @Override
        public void onDone(String id) {
            if (throat.ends(id, true)) return;
            main.post(() -> {
                if (of(id)) over();
            });
        }

        @Override
        public void onError(String id) {
            if (throat.ends(id, false)) return;
            onDone(id);
        }
    };

    /** Whether an answer is being said. */
    boolean busy() {
        return busy;
    }

    private void over() {
        serial++;
        busy = false;
        told.loud(0);
        told.said(Integer.MAX_VALUE, true);
    }

    private void beat(int mine, long from) {
        if (mine != serial) return;
        int at = (int) ((SystemClock.uptimeMillis() - from) / PART);
        float much = -1;
        synchronized (parts) {
            if (at < parts.size()) much = parts.get(at);
        }
        if (much >= 0) told.loud(much);
        main.postDelayed(() -> beat(mine, from), PART);
    }

    /** Word after word, at the pace of somebody who reads it out. */
    private void mime(String text, int mine) {
        int[] at = {0};
        Runnable next = new Runnable() {
            @Override
            public void run() {
                if (mine != serial) return;
                if (at[0] >= text.length()) {
                    over();
                    return;
                }
                int to = text.indexOf(' ', at[0] + 1), end = to < 0 ? text.length() : to, long_ = end - at[0];
                at[0] = end;
                told.said(end, false);
                told.loud(Math.min(0.85f, 0.35f + long_ * 0.06f));
                main.postDelayed(() -> {
                    if (mine == serial) told.loud(0.12f);
                }, 60 + long_ * 14L);
                main.postDelayed(this, 110 + long_ * 32L);
            }
        };
        next.run();
    }

    void hush() {
        serial++;
        busy = false;
        if (throat != null) throat.stop();
        if (mouth != null && ready) mouth.stop();
        if (flow != null) flow.stop();
        flow = null;
    }

    /* ---- an answer that comes with its own sound ---- */

    private Flow flow;

    /** One more piece of the answer, as words, as sound, or as both. The first one begins it. */
    void flow(String words, byte[] pcm, int hertz) {
        if (flow == null) {
            hush();
            busy = true;
            flow = new Flow(++serial, hertz > 0 ? hertz : 24000);
        }
        if (words != null) flow.letters += words.length();
        if (pcm != null) flow.add(pcm);
    }

    /** Nothing more comes. What is there is still heard to its end. */
    void whole() {
        if (flow != null) flow.whole = true;
    }

    private final class Flow implements Runnable {
        private final int mine, hertz;
        private final android.media.AudioTrack out;
        private final java.util.concurrent.LinkedBlockingQueue<byte[]> left = new java.util.concurrent.LinkedBlockingQueue<>();
        private final List<Float> louds = new ArrayList<>();
        private volatile boolean stops;
        boolean whole;
        int letters;
        private long frames;
        private double sum;
        private int count;

        Flow(int mine, int hertz) {
            this.mine = mine;
            this.hertz = hertz;
            int least = android.media.AudioTrack.getMinBufferSize(hertz, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            out = new android.media.AudioTrack.Builder()
                    .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ASSISTANT).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setAudioFormat(new AudioFormat.Builder().setSampleRate(hertz).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(Math.max(least, hertz / 2)).build();
            new Thread(this, "voice").start();
            main.postDelayed(this::beat, PART);
        }

        void add(byte[] pcm) {
            for (int i = 0; i + 1 < pcm.length; i += 2) {
                int v = (short) (pcm[i] & 0xff | pcm[i + 1] << 8);
                sum += (double) v * v;
                if (++count < hertz * PART / 1000) continue;
                louds.add((float) Math.min(1, Math.sqrt(sum / count) / 6500));
                sum = 0;
                count = 0;
            }
            frames += pcm.length / 2;
            left.add(pcm);
        }

        @Override
        public void run() {
            try {
                // A little is kept in hand: the pieces come over the network in uneven steps.
                byte[] part = left.take();
                Thread.sleep(120);
                out.play();
                while (!stops) {
                    for (int at = 0; part != null && at < part.length && !stops; ) {
                        int n = out.write(part, at, part.length - at);
                        if (n <= 0) {
                            stops = true;
                            break;
                        }
                        at += n;
                    }
                    part = left.poll(200, java.util.concurrent.TimeUnit.MILLISECONDS);
                }
            } catch (InterruptedException | IllegalStateException over) {
                stops = true;
            }
            out.release();
        }

        private void beat() {
            if (stops || mine != serial) return;
            long played = 0;
            try {
                played = out.getPlaybackHeadPosition() & 0xffffffffL;
            } catch (IllegalStateException over) {
                // It has just been let go.
            }
            int at = (int) (played * 1000 / hertz / PART);
            told.loud(at < louds.size() && played > 0 ? louds.get(at) : 0.05f);
            // The words come a little ahead of their sound. Until all of it is there, they are lit at the pace of speech.
            told.said(whole && frames > 0 ? (int) Math.min(letters, letters * played / frames + 2) : (int) Math.min(letters, played * 15 / hertz + 2), false);
            if (whole && (frames == 0 || played >= frames - hertz / 25)) {
                stops = true;
                flow = null;
                over();
                return;
            }
            main.postDelayed(this::beat, PART);
        }

        void stop() {
            stops = true;
            try {
                out.pause();
                out.flush();
            } catch (IllegalStateException over) {
                // It has just been let go.
            }
            left.add(new byte[0]);
        }
    }

    void close() {
        deaf();
        hush();
        if (mouth != null) mouth.shutdown();
        mouth = null;
    }
}
