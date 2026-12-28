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
    private boolean runs, flows;

    /** `quick` is how fast it goes: 20 takes a quarter of a second. */
    Glide(float quick, Runnable each) {
        this.quick = quick;
        this.each = each;
    }

    boolean runs() {
        return runs;
    }

    void go(float where) {
        flows = false;
        if (!ValueAnimator.areAnimatorsEnabled()) {
            jump(where);
            return;
        }
        to = where;
        begin();
    }

    private void begin() {
        if (runs || at == to) return;
        runs = true;
        last = 0;
        Choreographer.getInstance().postFrameCallback(this);
    }

    /** While an arrow is held: on at one even pace, so that it comes there in `secs`. Told again before that, it goes on without a stop. */
    void flow(float where, float secs) {
        if (!ValueAnimator.areAnimatorsEnabled()) {
            jump(where);
            return;
        }
        to = where;
        flows = true;
        speed = pace(at, to, secs);
        begin();
    }

    /** A little slower than it could be: the next word comes before the end is reached. */
    static float pace(float at, float to, float secs) {
        return (to - at) / (secs * 1.2f);
    }

    /** By the pace that is asked for now, or by the spring. */
    void to(float where, float secs) {
        if (secs > 0) flow(where, secs);
        else go(where);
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
        float real = last == 0 ? 1 / 60f : (now - last) / 1e9f, past = Math.min(0.034f, real);
        last = now;
        if (flows) {
            // A frame that came late is made good at once, so that the pace stays the same to the eye.
            float by = speed * Math.min(0.1f, real);
            if (Math.abs(by) >= Math.abs(to - at)) {
                at = to;
                runs = false;
                speed = 0;
            } else at += by;
            each.run();
            if (runs) Choreographer.getInstance().postFrameCallback(this);
            else if (done != null) done.run();
            return;
        }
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
