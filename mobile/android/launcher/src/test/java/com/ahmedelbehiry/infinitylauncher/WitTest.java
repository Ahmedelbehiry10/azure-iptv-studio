package com.ahmedelbehiry.infinitylauncher;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;

public final class WitTest {
    private static final List<String> APPS = List.of("YouTube", "Netflix", "Downloader", "الراديو");

    private static void is(String words, String what, String app, int n) {
        Wit.Wish w = Wit.of(words, APPS);
        assertNotNull(words, w);
        assertEquals(words, what + "/" + app + "/" + n, w.what + "/" + w.app + "/" + w.n);
    }

    @Test
    public void theScreenIsAskedInArabic() {
        is("اجعل المظهر نهاريا", "light", "", 0);
        is("اجعل المظهر ليليا", "night", "", 0);
        is("ضع Netflix في البداية", "move", "Netflix", 1);
        is("انقل يوتيوب إلى المكان 3", "move", "YouTube", 3);
        is("أخف الراديو", "hide", "الراديو", 0);
        is("أظهر الراديو", "show", "الراديو", 0);
        is("افتح نتفليكس", "open", "Netflix", 0);
        is("أوقف التلفاز بعد ٣٠ دقيقة", "sleep", "", 30);
        is("ألغ مؤقت السكون", "sleep", "", 0);
        is("أوقف التلفاز", "off", "", 0);
        is("أوقف أصوات التنقل", "ticks", "", 0);
        is("اجعل الصوت 40", "volume", "", 40);
        is("افتح الإعدادات", "control", "", 0);
    }

    @Test
    public void whatNeedsNoThinkingIsDoneAtOnce() {
        is("ما مباريات اليوم؟", "matches", "", 0);
        is("كيف الطقس اليوم؟", "weather", "", 0);
        is("كيف الطقس في دبي اليوم؟", "weather", "دبي", 0);
        is("weather in Dubai", "weather", "dubai", 0);
        is("ذكرني بعد 20 دقيقة بالشاي", "remind", "الشاي", 20);
        is("ذكرني بعد 2 ساعات بالدواء", "remind", "الدواء", 120);
        is("شغل أم كلثوم على يوتيوب", "tube", "ام كلثوم", 0);
        is("كم الساعة؟", "time", "", 0);
        assertTrue(Wit.many("افتح يوتيوب وبعدين وطي الصوت"));
        assertTrue(Wit.many("اجعل المظهر ليليا واخفض الصوت"));
        assertFalse(Wit.many("اجعل المظهر ليليا"));
    }

    @Test
    public void andInEnglish() {
        is("Use the light theme", "light", "", 0);
        is("Hide YouTube", "hide", "YouTube", 0);
        is("Turn the TV off in 45 minutes", "sleep", "", 45);
    }

    @Test
    public void whatIsNotOfThisScreenGoesOn() {
        assertNull(Wit.of("رشح لي فيلما لهذه الليلة", APPS));
        assertNull(Wit.of("ما أحدث أفلام Netflix؟", APPS));
    }
}
