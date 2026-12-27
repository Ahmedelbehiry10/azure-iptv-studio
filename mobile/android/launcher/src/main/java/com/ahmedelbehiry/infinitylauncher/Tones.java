package com.ahmedelbehiry.infinitylauncher;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.os.SystemClock;

/** The three sounds of this screen, at the volume of the television. */
final class Tones {
    private final SoundPool pool = new SoundPool.Builder().setMaxStreams(3).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
    private final int start, move, pick;
    private final long made = SystemClock.elapsedRealtime();

    /** `greet` is for a television that was turned on just now. */
    Tones(Context app, boolean greet) {
        pool.setOnLoadCompleteListener((p, id, bad) -> {
            // Later than this it would sound like a mistake.
            if (bad == 0 && greet && id == startId() && SystemClock.elapsedRealtime() - made < 1500) p.play(id, 1, 1, 2, 0, 1);
        });
        start = pool.load(app, R.raw.sound_startup, 1);
        move = pool.load(app, R.raw.sound_move, 1);
        pick = pool.load(app, R.raw.sound_select, 1);
    }

    private int startId() {
        return start;
    }

    void move() {
        pool.play(move, 1, 1, 0, 0, 1);
    }

    void pick() {
        pool.play(pick, 1, 1, 1, 0, 1);
    }

    void close() {
        pool.release();
    }
}
