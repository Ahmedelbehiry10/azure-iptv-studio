package com.ahmedelbehiry.voice;

import android.content.SharedPreferences;
import android.media.AudioFormat;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

/** Finds a woman's or a man's voice among those that the device has. Android does not say which is which, so each one says a few words that nobody hears, and how high it speaks is measured. That is done once and kept. */
public final class Throat {
    /** Where the voices of women begin, in hertz. */
    private static final double HIGH = 160;
    private static final String TRY = "try:";
    private final TextToSpeech mouth;
    private final SharedPreferences store;
    private final File spare;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ByteArrayOutputStream sound = new ByteArrayOutputStream();
    private final ArrayDeque<Voice> left = new ArrayDeque<>();
    private volatile String now = "";
    private int rate, serial;
    private Runnable after;

    public Throat(TextToSpeech mouth, SharedPreferences store, File folder) {
        this.mouth = mouth;
        this.store = store;
        spare = new File(folder, "throat.wav");
    }

    /** `then` runs with the right voice set, or with the usual one of the device where there is no better. */
    public void pick(String tongue, boolean man, Runnable then) {
        stop();
        List<Voice> all = of(tongue);
        for (Voice v : all) if (!store.contains(v.getName())) left.add(v);
        int mine = ++serial;
        after = () -> {
            after = null;
            left.clear();
            now = "";
            Voice best = null;
            for (Voice v : all) {
                float high = store.getFloat(v.getName(), 0);
                if (high <= 0 || high < HIGH != man) continue;
                if (best == null || v.getQuality() > best.getQuality()) best = v;
            }
            if (best != null) mouth.setVoice(best);
            then.run();
        };
        next();
        // Whoever waits for an answer does not wait long for this.
        main.postDelayed(() -> {
            if (mine == serial && after != null) after.run();
        }, 5000);
    }

    private List<Voice> of(String tongue) {
        List<Voice> out = new ArrayList<>();
        try {
            Set<Voice> all = mouth.getVoices();
            if (all != null) for (Voice v : all) if (v != null && v.getLocale() != null && v.getLocale().getLanguage().equals(new java.util.Locale(tongue).getLanguage()) && !v.isNetworkConnectionRequired() && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) out.add(v);
        } catch (RuntimeException none) {
            // Some makers' voices cannot tell what they have.
        }
        out.sort((a, b) -> a.getName().compareTo(b.getName()));
        return out.size() > 10 ? out.subList(0, 10) : out;
    }

    private void next() {
        Voice v = left.poll();
        if (v == null) {
            if (after != null) after.run();
            return;
        }
        synchronized (sound) {
            sound.reset();
            rate = 0;
        }
        now = v.getName();
        String words = "ar".equals(v.getLocale().getLanguage()) ? "مساء الخير، ماذا نشاهد اليوم" : "Good evening, one two three four";
        if (mouth.setVoice(v) != TextToSpeech.SUCCESS || mouth.synthesizeToFile(words, null, spare, TRY + now) != TextToSpeech.SUCCESS) next();
    }

    /** No answer is wanted any more. */
    public void stop() {
        serial++;
        after = null;
        left.clear();
        now = "";
    }

    /** These three are told by the listener of the voice. They say whether the sound was only a trial. */
    public boolean begins(String id, int hertz, int format, int channels) {
        if (!id.startsWith(TRY)) return false;
        synchronized (sound) {
            sound.reset();
            rate = format == AudioFormat.ENCODING_PCM_16BIT && channels == 1 ? hertz : 0;
        }
        return true;
    }

    public boolean sounds(String id, byte[] part) {
        if (!id.startsWith(TRY)) return false;
        synchronized (sound) {
            sound.write(part, 0, part.length);
        }
        return true;
    }

    public boolean ends(String id, boolean well) {
        if (!id.startsWith(TRY)) return false;
        byte[] all;
        int hertz;
        synchronized (sound) {
            all = sound.toByteArray();
            hertz = rate;
        }
        String name = id.substring(TRY.length());
        if (well && hertz > 0) {
            float high = (float) height(all, hertz);
            if (high > 0) store.edit().putFloat(name, high).apply();
        }
        main.post(() -> {
            if (!spare.delete() && spare.exists()) spare.deleteOnExit();
            if (name.equals(now)) next();
        });
        return true;
    }

    /** How high a voice speaks in the middle of its speech, in hertz, or nothing when there is no voice in it. */
    public static double height(byte[] pcm, int rate) {
        int step = Math.max(1, rate / 8000), n = pcm.length / 2 / step, size = 8000 * 40 / 1000;
        double hertz = rate / (double) step;
        float[] s = new float[n];
        for (int i = 0; i < n; i++) {
            double sum = 0;
            for (int k = 0; k < step; k++) {
                int at = (i * step + k) * 2;
                sum += (short) (pcm[at] & 0xff | pcm[at + 1] << 8);
            }
            s[i] = (float) (sum / step);
        }
        List<Double> found = new ArrayList<>();
        int low = (int) (hertz / 400), high = (int) (hertz / 70);
        for (int from = 0; from + size + high < n; from += size / 2) {
            double own = 0;
            for (int i = 0; i < size; i++) own += s[from + i] * s[from + i];
            // Silence, and what is only breath, have no height.
            if (Math.sqrt(own / size) < 500) continue;
            double[] like = new double[high + 1];
            double best = 0;
            for (int lag = low; lag <= high; lag++) {
                double both = 0, other = 0;
                for (int i = 0; i < size; i++) {
                    both += s[from + i] * s[from + i + lag];
                    other += s[from + i + lag] * s[from + i + lag];
                }
                like[lag] = both / Math.sqrt(own * other + 1);
                best = Math.max(best, like[lag]);
            }
            if (best < 0.6) continue;
            // The shortest that is nearly as good: twice as long is the same sound an octave lower.
            for (int lag = low + 1; lag < high; lag++) if (like[lag] > best * 0.9 && like[lag] >= like[lag - 1] && like[lag] >= like[lag + 1]) {
                found.add(hertz / lag);
                break;
            }
        }
        if (found.size() < 4) return 0;
        double[] all = new double[found.size()];
        for (int i = 0; i < all.length; i++) all[i] = found.get(i);
        Arrays.sort(all);
        return all[all.length / 2];
    }
}
