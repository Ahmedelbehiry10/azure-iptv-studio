package com.ahmedelbehiry.infinitylauncher;

import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Understands what is asked of this screen itself, in Arabic and in English. Whatever it does not know is for the thinking of the assistant. */
final class Wit {
    /** What to do, with which app, and with which number. */
    static final class Wish {
        /** `app` is the name of the app, or the words that go with the wish. */
        final String what, app;
        final int n;

        Wish(String what, String app, int n) {
            this.what = what;
            this.app = app;
            this.n = n;
        }
    }

    private Wit() {
    }

    /** The same letters however they were typed. */
    static String plain(String s) {
        StringBuilder out = new StringBuilder();
        for (char c : s.toLowerCase(Locale.ROOT).replaceAll("[\\u064b-\\u0652\\u0640]", "").toCharArray()) out.append(switch (c) {
            case 'أ', 'إ', 'آ' -> 'ا';
            case 'ى' -> 'ي';
            case 'ة' -> 'ه';
            default -> c >= '\u0660' && c <= '\u0669' ? (char) (c - '\u0660' + '0') : c;
        });
        return out.toString().replaceAll("[؟?!.,،]", " ").replaceAll("\\s+", " ").trim();
    }

    private static boolean has(String s, String of) {
        return Pattern.compile("(^|[ وب])(?:" + of + ")($| )").matcher(s).find();
    }

    /** The names that people say for apps whose sign has another one. */
    private static final String[][] CALLED = {{"youtube", "يوتيوب"}, {"netflix", "نتفليكس", "نتفلكس"}, {"shahid", "شاهد"}, {"downloader", "داونلودر"}, {"spotify", "سبوتيفاي"}, {"prime video", "برايم", "امازون"}, {"disney", "ديزني"}, {"twitch", "تويتش"}, {"chrome", "كروم"}};

    private static boolean named(String s, String name) {
        return Pattern.compile("(^|[ وبل])(?:ال)?" + Pattern.quote(name) + "($| )").matcher(s).find();
    }

    static String app(String s, List<String> names) {
        String best = "";
        for (String n : names) {
            String p = plain(n);
            boolean said = p.length() > 1 && named(s, p);
            for (String[] c : CALLED) if (p.contains(c[0])) for (String x : c) said |= named(s, plain(x));
            if (said && n.length() > best.length()) best = n;
        }
        return best;
    }

    /** The city that was named, or nothing for the person's own. */
    private static String city(String s) {
        Matcher m = Pattern.compile(" (?:في|in) (.+)$").matcher(s);
        return m.find() ? m.group(1).replaceAll("(^| )(?:مدينه|اليوم|الان|غدا|بكره|today|now|tomorrow)(?= |$)", "").trim() : "";
    }

    /** Several wishes in one sentence, or a long one, are better thought about than guessed. */
    static boolean many(String words) {
        String s = plain(words);
        return s.split(" ").length > 7 || Pattern.compile(" (?:و(?:افتح|شغل|اجعل|خل|اخف|اظهر|ضع|ارفع|اخفض|اطف|ذكر|نبه|بعد)\\S*|ثم|وبعدين|and|then) ").matcher(s).find();
    }

    /** Nothing, when the words are not about this screen. */
    static Wish of(String words, List<String> names) {
        String s = plain(words), app = app(s, names);
        Matcher d = Pattern.compile("\\d+").matcher(s);
        int n = d.find() ? Integer.parseInt(d.group().length() > 4 ? "9999" : d.group()) : 0;
        boolean off = has(s, "اخف|اخفي|اخفاء|اقفل|اغلق|اوقف|وقف|الغ|الغي|الغاء|عطل|شيل|hide|off|stop|disable|cancel|remove");
        Matcher tube = Pattern.compile("^(?:ابحث(?: في)?(?: يوتيوب| youtube)? عن|دور علي|شغل|search(?: youtube)? for|play) (.+?) (?:في|علي|on|in) (?:ال)?(?:يوتيوب|youtube)$").matcher(s);
        if (tube.find()) return new Wish("tube", tube.group(1), 0);
        if (!app.isEmpty()) {
            if (has(s, "اخف|اخفي|اخفاء|شيل|hide")) return new Wish("hide", app, 0);
            if (has(s, "اظهر|اظهار|رجع|اعد|show|unhide")) return new Wish("show", app, 0);
            if (has(s, "رتب|انقل|حرك|ضع|حط|قدم|move|put")) return new Wish("move", app, has(s, "البدايه|الاول|اولا|first") ? 1 : n > 0 ? n : 1);
            if (has(s, "افتح|شغل|open|start|launch")) return new Wish("open", app, 0);
            return null;
        }
        if (has(s, "مظهر|المظهر|ثيم|الثيم|الوضع|وضع|look|theme|mode")) {
            if (has(s, "تلقائي|تلقائيا|auto|automatic")) return new Wish("auto", "", 0);
            if (has(s, "نهاري|نهاريا|النهاري|فاتح|ابيض|الابيض|light|day|white")) return new Wish("light", "", 0);
            if (has(s, "ليلي|ليليا|الليلي|داكن|اسود|الاسود|dark|night|black")) return new Wish("night", "", 0);
        }
        if (has(s, "تباين|التباين|contrast")) return new Wish("sharp", "", off ? 0 : 1);
        if (has(s, "حركه الواجهه|الحركه|motion")) return new Wish("motion", "", off ? 0 : 1);
        if (has(s, "اصوات|الاصوات|اصوات التنقل|key sounds|sounds")) return new Wish("ticks", "", off ? 0 : 1);
        if (has(s, "مؤقت|المؤقت|timer") || n > 0 && has(s, "دقيقه|دقائق|minutes|minute") && has(s, "التلفاز|التلفزيون|tv|sleep")) return n > 0 || off ? new Wish("sleep", "", n) : null;
        if (has(s, "اطفئ|اطفي|اطفاء|اوقف|اغلق|turn off") && has(s, "التلفاز|التلفزيون|الشاشه|tv")) return new Wish("off", "", 0);
        if (has(s, "الصوت|صوت|volume")) {
            if (has(s, "اكتم|كتم|اسكت|mute")) return new Wish("volume", "", 0);
            if (n > 0 && n <= 100) return new Wish("volume", "", n);
            if (has(s, "ارفع|زد|اعل|علي|up|louder")) return new Wish("volume", "", 1000);
            if (has(s, "اخفض|قلل|وطي|down|quieter")) return new Wish("volume", "", -1000);
        }
        if (has(s, "ذكرني|فكرني|نبهني|remind me") && n > 0 && has(s, "دقيقه|دقائق|ساعه|ساعات|minutes|minute|hour|hours")) {
            String of = s.replaceAll("^.*?(?:دقيقه|دقائق|ساعه|ساعات|minutes|minute|hours|hour) ?", "").replaceFirst("^(?:ب|to |with )", "");
            return new Wish("remind", of, has(s, "ساعه|ساعات|hour|hours") ? n * 60 : n);
        }
        if (has(s, "تذكيراتي|التذكيرات|my reminders|reminders")) return new Wish("reminders", "", 0);
        if (has(s, "الطقس|طقس|الجو|weather")) return new Wish("weather", city(s), 0);
        if (has(s, "الصلاه|الاذان|prayer|prayers")) return new Wish("prayers", city(s), 0);
        if (has(s, "الساعه كم|كم الساعه|what time")) return new Wish("time", "", 0);
        if (has(s, "مباريات|ماتشات|matches") && has(s, "اليوم|النهارده|today")) return new Wish("matches", "", 0);
        if (s.matches("(?:وقف|اوقف|pause)(?: التشغيل| الموسيقي| music)?")) return new Wish("pause", "", 0);
        if (has(s, "اعدادات|الاعدادات|settings")) return new Wish("control", "", 0);
        if (has(s, "كل التطبيقات|التطبيقات|all apps|apps")) return new Wish("apps", "", 0);
        if (has(s, "المداخل|مداخل|inputs|hdmi")) return new Wish("inputs", "", 0);
        if (has(s, "24|12") && has(s, "ساعه|الساعه|clock|hours")) return new Wish("clock", "", n);
        return null;
    }
}
