package com.ahmedelbehiry.infinitylauncher;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.service.dreams.DreamService;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** The screensaver: the room of the look, half dark, and a clock that never stands long in one place. */
public final class Dream extends DreamService {
    private final Handler main = new Handler(Looper.getMainLooper());
    private Life life;
    private TextView clock, day;
    private LinearLayout words;
    private String tongue = "ar";
    private int at;

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);
        setFullscreen(true);
        Look look = Look.of("", "");
        try {
            JSONObject s = new JSONObject(getSharedPreferences("Home", MODE_PRIVATE).getString("shelf", "{}")).optJSONObject("shelf");
            if (s != null) {
                look = Own.of(this).on("follow", false) ? Look.of(s.optString("look"), s.optString("tone")) : Look.of("night", Own.of(this).text("tone", "gold"));
                tongue = s.optString("tongue", "ar");
            }
        } catch (JSONException none) {
            // The first look stays.
        }
        float u = getResources().getDisplayMetrics().widthPixels / 1920f;
        FrameLayout frame = new FrameLayout(this);
        ImageView room = new ImageView(this);
        room.setScaleType(ImageView.ScaleType.CENTER_CROP);
        try (InputStream in = getAssets().open(look.room + ".webp")) {
            BitmapFactory.Options how = new BitmapFactory.Options();
            how.inPreferredConfig = Bitmap.Config.RGB_565;
            room.setImageBitmap(BitmapFactory.decodeStream(in, null, how));
        } catch (IOException none) {
            // The clock is enough.
        }
        FrameLayout.LayoutParams whole = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        frame.setBackgroundColor(0xff000000);
        frame.addView(room, whole);
        life = new Life(this);
        life.dress(look);
        frame.addView(life, whole);
        View dark = new View(this);
        dark.setBackgroundColor(0xb0000000);
        frame.addView(dark, whole);
        words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.setGravity(Gravity.CENTER_HORIZONTAL);
        clock = text(Typeface.create("sans-serif-light", Typeface.NORMAL), 170 * u, 0xe6ffffff);
        day = text(Typeface.create("sans-serif", Typeface.NORMAL), 36 * u, 0xb3ffffff);
        words.addView(clock);
        words.addView(day);
        frame.addView(words, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        setContentView(frame);
    }

    private TextView text(Typeface face, float size, int colour) {
        TextView t = new TextView(this);
        t.setTypeface(face);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, size);
        t.setTextColor(colour);
        t.setIncludeFontPadding(false);
        return t;
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            Date now = new Date();
            clock.setText(new SimpleDateFormat(DateFormat.is24HourFormat(Dream.this) ? "H:mm" : "h:mm", Locale.ROOT).format(now));
            day.setText(new SimpleDateFormat("EEEE d MMMM", Locale.forLanguageTag("ar".equals(tongue) ? "ar-EG-u-nu-latn" : tongue)).format(now));
            // The same light in the same place for hours marks a screen.
            float w = getResources().getDisplayMetrics().widthPixels, h = getResources().getDisplayMetrics().heightPixels;
            words.animate().translationX((float) Math.sin(at * 1.9) * w * 0.24f).translationY((float) Math.cos(at * 1.3) * h * 0.24f).setDuration(at == 0 ? 0 : 4000).setInterpolator(Tile.EASE).start();
            at++;
            main.postDelayed(this, 60000 - System.currentTimeMillis() % 60000);
        }
    };

    @Override
    public void onDreamingStarted() {
        super.onDreamingStarted();
        life.run(true);
        tick.run();
    }

    @Override
    public void onDreamingStopped() {
        life.run(false);
        main.removeCallbacks(tick);
        super.onDreamingStopped();
    }
}
