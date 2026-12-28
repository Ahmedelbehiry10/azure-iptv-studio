package com.ahmedelbehiry.infinitylauncher;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** A reminder over whatever is watched: a card at the top, and two keys. What lies below stays in sight. */
public final class Notice extends Activity {
    private final Handler main = new Handler(Looper.getMainLooper());
    private Speech speech;
    private JSONArray due = new JSONArray();
    private float u;
    private Look look;
    private String tongue;
    private Typeface plain, bold;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        u = getResources().getDisplayMetrics().widthPixels / 1920f;
        plain = Home.letters(this, 400);
        bold = Home.letters(this, 600);
        Own own = Own.of(this);
        look = Look.of("light".equals(own.text("look", "night")) ? "light" : "night", own.text("tone", "gold"));
        tongue = own.text("tongue", "");
        if (tongue.isEmpty()) try {
            org.json.JSONObject s = new org.json.JSONObject(getSharedPreferences("Home", MODE_PRIVATE).getString("shelf", "{}")).optJSONObject("shelf");
            tongue = s == null ? "ar" : s.optString("tongue", "ar");
        } catch (JSONException none) {
            tongue = "ar";
        }
        speech = new Speech(this, new Speech.Told() {
            @Override
            public void heard(String words, boolean whole) {
            }

            @Override
            public void loud(float much) {
            }

            @Override
            public void said(int letters, boolean over) {
            }
        });
        take(getIntent());
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        take(it);
    }

    private TextView text(String s, float size, int colour, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, Look.size(size) * u);
        t.setTextColor(colour);
        t.setTypeface(bold ? this.bold : plain);
        return t;
    }

    private void take(Intent it) {
        try {
            JSONArray more = new JSONArray(String.valueOf(it.getStringExtra("due")));
            for (int i = 0; i < more.length(); i++) due.put(more.get(i));
        } catch (JSONException none) {
            finish();
            return;
        }
        if (due.length() == 0) {
            finish();
            return;
        }
        boolean rtl = "ar".equals(tongue);
        FrameLayout all = new FrameLayout(this);
        all.setLayoutDirection(rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        LinearLayout card = new LinearLayout(this);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(Math.round(40 * u), Math.round(28 * u), Math.round(32 * u), Math.round(28 * u));
        GradientDrawable d = new GradientDrawable();
        d.setColor(look.night & 0xffffff | 0xf2000000);
        d.setCornerRadius(40 * u);
        d.setStroke(Math.max(1, Math.round(2 * u)), look.gold & 0xffffff | 0x80000000);
        card.setBackground(d);
        card.setElevation(30 * u);
        ImageView bell = new ImageView(this);
        bell.setImageResource(R.drawable.bell);
        bell.setColorFilter(look.gold);
        card.addView(bell, Math.round(64 * u), Math.round(64 * u));
        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.setPadding(Math.round(30 * u), 0, Math.round(30 * u), 0);
        StringBuilder said = new StringBuilder();
        for (int i = 0; i < due.length(); i++) said.append(i > 0 ? "\n" : "").append(due.optJSONObject(i).optString("text"));
        TextView what = text(said.toString(), 36, look.text, true);
        what.setMaxLines(3);
        words.addView(what);
        words.addView(text(Words.of("reminder", tongue) + "  " + new SimpleDateFormat("h:mm", Locale.forLanguageTag(rtl ? "ar-EG-u-nu-latn" : tongue)).format(new Date(due.optJSONObject(due.length() - 1).optLong("at"))), 24, look.soft, false));
        card.addView(words, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        Button yes = key(Words.of("okay", tongue), this::finish);
        card.addView(yes);
        card.addView(key(Words.of("ten-more", tongue), () -> {
            try {
                Diary diary = new Diary(this);
                for (int i = 0; i < due.length(); i++) diary.remind(System.currentTimeMillis() + 600000, due.optJSONObject(i).optString("text"), "once");
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
            finish();
        }));
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(1240 * u), FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        at.topMargin = Math.round(54 * u);
        all.addView(card, at);
        setContentView(all);
        yes.requestFocus();
        card.setTranslationY(-220 * u);
        card.animate().translationY(0).setDuration(420).setInterpolator(Tile.EASE).start();
        Bell.chime(this);
        main.removeCallbacksAndMessages(null);
        main.postDelayed(() -> speech.speak(said.toString(), tongue, Speech.man(Own.of(this)), Own.of(this).on("mind-voice", true)), 1400);
        // Nobody may be in the room.
        main.postDelayed(this::finish, 90000);
    }

    private Button key(String name, Runnable go) {
        Button b = new Button(this);
        b.setText(name);
        b.setAllCaps(false);
        b.setTypeface(bold);
        b.setTextSize(TypedValue.COMPLEX_UNIT_PX, 26 * u);
        b.setPadding(Math.round(32 * u), 0, Math.round(32 * u), 0);
        b.setStateListAnimator(null);
        b.setOnClickListener(v -> go.run());
        View.OnFocusChangeListener dress = (v, on) -> {
            GradientDrawable d = new GradientDrawable();
            d.setCornerRadius(38 * u);
            d.setColor(on ? look.gold : look.field);
            b.setBackground(d);
            b.setTextColor(on ? 0xff1b1306 : look.text);
            b.setScaleX(on ? 1.05f : 1);
            b.setScaleY(on ? 1.05f : 1);
        };
        b.setOnFocusChangeListener(dress);
        dress.onFocusChange(b, false);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, Math.round(76 * u));
        p.setMarginStart(Math.round(16 * u));
        b.setLayoutParams(p);
        return b;
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        speech.close();
        super.onDestroy();
    }
}
