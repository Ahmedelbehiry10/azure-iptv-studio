package com.ahmedelbehiry.infinitystudio;

import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import com.ahmedelbehiry.voice.Throat;

import java.util.ArrayList;
import java.util.Locale;

/** The ears and the voice that the phone has by itself, for the moments in which the line to Google's assistant is not there. */
final class Voice implements RecognitionListener {
    interface Done {
        /** What was heard, or why nothing was. */
        void with(String text, String why);
    }

    interface Ear {
        void tell(String event, String text);
    }

    private final Activity app;
    private final Ear ear;
    private SpeechRecognizer ears;
    private Done waiting;
    private String last = "";
    private TextToSpeech mouth;
    private Throat throat;
    private boolean ready;
    private Runnable spoken, first;
    private int serial;

    Voice(Activity app, Ear ear) {
        this.app = app;
        this.ear = ear;
    }

    /** `names` are what the person is likely to say: titles, actors and teams of their own. */
    void listen(String tongue, ArrayList<String> names, Done done) {
        deaf();
        if (!SpeechRecognizer.isRecognitionAvailable(app)) {
            done.with("", "none");
            return;
        }
        waiting = done;
        last = "";
        ears = SpeechRecognizer.createSpeechRecognizer(app);
        ears.setRecognitionListener(this);
        Intent how = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tongue)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, app.getPackageName())
                // People stop to think in the middle of a wish.
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1600L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1300L);
        if (Build.VERSION.SDK_INT >= 33 && !names.isEmpty()) how.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, names);
        // Only a sure sign changes the language: fast Egyptian is not to be taken for English.
        // A person who speaks Arabic says names in English, and the other way round.
        if (Build.VERSION.SDK_INT >= 34) {
            how.putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true);
            how.putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_SWITCH, RecognizerIntent.LANGUAGE_SWITCH_HIGH_PRECISION);
            ArrayList<String> both = new ArrayList<>(java.util.Arrays.asList("ar-EG", "en-US"));
            if (!both.contains(tongue)) both.add(tongue);
            how.putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES, both);
            how.putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES, both);
        }
        ears.startListening(how);
    }

    void deaf() {
        end("", "ended");
    }

    private void end(String text, String why) {
        SpeechRecognizer had = ears;
        ears = null;
        if (had != null) {
            had.cancel();
            had.destroy();
        }
        Done done = waiting;
        waiting = null;
        if (done != null) done.with(text, why);
    }

    private static String best(Bundle from) {
        ArrayList<String> all = from == null ? null : from.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() || all.get(0) == null ? "" : all.get(0).trim();
    }

    @Override
    public void onResults(Bundle from) {
        String text = best(from);
        if (text.isEmpty()) text = last;
        end(text, text.isEmpty() ? "quiet" : "");
    }

    @Override
    public void onPartialResults(Bundle from) {
        String text = best(from);
        if (text.isEmpty() || waiting == null) return;
        last = text;
        ear.tell("heard", text);
    }

    @Override
    public void onError(int code) {
        // The words that were understood before the line broke are better than none.
        if (!last.isEmpty()) end(last, "");
        else end("", code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "quiet" : code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "permission" : code == SpeechRecognizer.ERROR_NETWORK || code == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "line" : code == SpeechRecognizer.ERROR_AUDIO ? "microphone" : "none");
    }

    @Override
    public void onRmsChanged(float level) {
        if (waiting != null) ear.tell("loudness", String.valueOf(Math.max(0, Math.min(1, (level + 2) / 12))));
    }

    @Override
    public void onReadyForSpeech(Bundle how) {
        if (waiting != null) ear.tell("heard", "");
    }

    @Override
    public void onBeginningOfSpeech() {}

    @Override
    public void onBufferReceived(byte[] part) {}

    @Override
    public void onEndOfSpeech() {}

    @Override
    public void onEvent(int kind, Bundle with) {}

    /* ---- the voice ---- */

    /** `then` runs when the last word was spoken, or at once where the phone has no such voice. */
    void speak(String text, String tongue, boolean man, Runnable then) {
        hush();
        spoken = then;
        String id = String.valueOf(++serial);
        Runnable go = () -> {
            if (!id.equals(String.valueOf(serial))) return;
            Locale want = Locale.forLanguageTag(tongue);
            int can = ready ? mouth.setLanguage(want) : TextToSpeech.LANG_NOT_SUPPORTED;
            if (can < 0 && ready) can = mouth.setLanguage(new Locale(want.getLanguage()));
            if (can < 0) {
                over(id);
                return;
            }
            throat.pick(want.getLanguage(), man, () -> {
                if (id.equals(String.valueOf(serial)) && mouth.speak(text.substring(0, Math.min(text.length(), 1500)), TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) over(id);
            });
        };
        if (mouth != null) {
            if (ready) go.run();
            else first = go;
            return;
        }
        first = go;
        mouth = new TextToSpeech(app, status -> app.runOnUiThread(() -> {
            if (mouth == null) return;
            ready = status == TextToSpeech.SUCCESS;
            throat = new Throat(mouth, app.getSharedPreferences("throat", android.content.Context.MODE_PRIVATE), app.getCacheDir());
            if (ready) mouth.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String of) {}

                @Override
                public void onBeginSynthesis(String of, int hertz, int format, int channels) {
                    throat.begins(of, hertz, format, channels);
                }

                @Override
                public void onAudioAvailable(String of, byte[] sound) {
                    throat.sounds(of, sound);
                }

                @Override
                public void onDone(String of) {
                    if (!throat.ends(of, true)) over(of);
                }

                @Override
                public void onError(String of) {
                    if (!throat.ends(of, false)) over(of);
                }

                @Override
                public void onRangeStart(String of, int start, int end, int frame) {
                    app.runOnUiThread(() -> {
                        if (of.equals(String.valueOf(serial)) && spoken != null) ear.tell("saying", String.valueOf(start));
                    });
                }
            });
            Runnable now = first;
            first = null;
            if (now != null) now.run();
        }));
    }

    private void over(String id) {
        app.runOnUiThread(() -> {
            if (!id.equals(String.valueOf(serial))) return;
            Runnable then = spoken;
            spoken = null;
            if (then != null) then.run();
        });
    }

    void hush() {
        serial++;
        first = null;
        if (throat != null) throat.stop();
        if (mouth != null && ready) mouth.stop();
        Runnable then = spoken;
        spoken = null;
        if (then != null) then.run();
    }

    void close() {
        deaf();
        hush();
        if (mouth != null) mouth.shutdown();
        mouth = null;
    }
}
