package com.ahmedelbehiry.infinitystudio.stage;

import android.animation.ValueAnimator;
import android.view.Choreographer;

/** One number that goes softly to where it is wanted, and may be sent elsewhere on the way without a jerk. It never goes past its end. */
final class Glide implements Choreographer.FrameCallback {
    private final float quick;
    private final Runnable each;
    Runnable done;
    float at, to;
    private float speed;
    private long last;
    private boolean runs;

    /** `quick` is how fast it goes: 20 takes a quarter of a second. */
    Glide(float quick, Runnable each) {
        this.quick = quick;
        this.each = each;
    }

    boolean runs() {
        return runs;
    }

    void go(float where) {
        if (!ValueAnimator.areAnimatorsEnabled()) {
            jump(where);
            return;
        }
        to = where;
        if (runs || at == to) return;
        runs = true;
        last = 0;
        Choreographer.getInstance().postFrameCallback(this);
    }

    void jump(float where) {
        if (runs) Choreographer.getInstance().removeFrameCallback(this);
        runs = false;
        speed = 0;
        at = to = where;
        each.run();
        if (done != null) done.run();
    }

    void stop() {
        if (runs) Choreographer.getInstance().removeFrameCallback(this);
        runs = false;
        speed = 0;
    }

    /** One step of a spring that is held just so tight that it does not swing. */
    static void step(float[] s, float to, float quick, float past) {
        float far = s[0] - to, e = (float) Math.exp(-quick * past), c = (s[1] + quick * far) * past;
        s[0] = to + (far + c) * e;
        s[1] = (s[1] - quick * c) * e;
    }

    @Override
    public void doFrame(long now) {
        if (!runs) return;
        float past = last == 0 ? 1 / 60f : Math.min(0.034f, (now - last) / 1e9f);
        last = now;
        float[] s = {at, speed};
        step(s, to, quick, past);
        at = s[0];
        speed = s[1];
        if (Math.abs(at - to) < 0.4f && Math.abs(speed) < 12) {
            at = to;
            speed = 0;
            runs = false;
        }
        each.run();
        if (runs) Choreographer.getInstance().postFrameCallback(this);
        else if (done != null) done.run();
    }
}
