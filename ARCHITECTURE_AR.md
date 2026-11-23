## NOVA 4.8 — البحث عبر جميع الاشتراكات

- `server.mjs`: مسار `GET /api/library/search` يستخدم فهرس Xtream المحلي أو البيانات المحفوظة في ذاكرة الخادم مع حد للنتائج، وتحديد 3 طلبات متزامنة. يرجع فقط قائمة بيضاء من بيانات المحتوى ولا يرسل روابط البث أو أسرار مزودي الخدمة.
- `public/shared/unified-library.js`: تنقية نتائج البحث وتجميع العناوين المتشابهة دون دمج السنوات المختلفة.
- `public/app.js`: واجهة المكتبة الموحدة، اختيار المصادر، اختيار مصدر التشغيل، وإعادة استخدام مسار التفاصيل/المشغل الموجود.
- `public/unified.css`: تصميم الشاشة الجديدة مع دعم RTL واستجابة لتغيير حجم النافذة.
- الاختبار الأول بدون فهرس قد يكون أبطأ من البحث اللاحق. نتائج M3U تجري تصفيتها على خادم NOVA بدل نقل روابطها للواجهة.

---

# إضافات NOVA 4.4

- `desktop/catalog-index.mjs`: فهرسة SQLite المحلية وواجهات البحث/الصفحات.
- `server.mjs`: `/api/catalog/page` + `/api/catalog/index/clear`، وحدود الكاش، وتقليل الطلبات المتزامنة للمزود.
- `public/app.js`: عرض صفحات Xtream المتدرجة والبحث والترتيب على مستوى الفهرس.
- لمعرفة حدود التحسين والتوافق اقرأ `CHANGELOG_4_4_AR.md`.

---

# إضافة 4.3: دليل برامج مؤجل وتشخيص آمن

- `server.mjs`: `POST /api/epg/batch` مرتبط بملف اشتراك مسجل ومصادقة محلية؛ يتحقق من IDs، حد 30 قناة، 4 طلبات متزامنة، حقول محددة من الرد، وتحكم في كاش EPG. `GET /api/epg` يعيد البيانات المنقحة للقناة المفتوحة.
- `public/shared/nova-epg.js`: فك ترميز النص Base64 باحتمال UTF-8، تمييز التواريخ ذات المنطقة الزمنية من النصوص المحلية، تحديد البرنامج الحالي والتالي بدون اختلاق وقت.
- `public/app.js` + `public/guide.css`: دليل قنوات بتحميل تدريجي وتصفية وبحث وتشغيل سريع.
- `public/shared/nova-diagnostics.js`: تقرير تشخيص محصور في بيانات فنية وإشارات فشل مع أسماء أكواد آمنة، بلا بيانات المستخدم أو روابط البث.
- الاختبارات: `tests/epg-diagnostics.test.mjs` بالإضافة إلى اختبار دمج للدفعات في `tests/integration.test.mjs`.

---

# بنية NOVA 4.0 — Windows

`Renderer (public/)` → واجهة Electron المحمية عبر preload → IPC بنطاق ضيق في `desktop/main.cjs` → خادم `server.mjs` على 127.0.0.1 فقط → مزود IPTV الذي أضافه المستخدم.

## حسابات المحتوى

ملفات Xtream محفوظة بواسطة الخادم المحلي في مجلد `~/.nova-iptv` باستخدام AES-256-GCM ومفتاح محلي؛ تبقى هذه الآلية من الإصدارات السابقة. ينبغي تطوير حماية المفتاح عبر Windows DPAPI / SafeStorage في إصدار لاحق. لا تُعرض بيانات الدخول للـ Renderer بعد حفظها.

## استكمال التنزيلات

- إنشاء رابط تنزيل مؤقت: API `/api/download-link` أو `/api/download-batch`.
- إثبات صلاحية رابط مؤقت قُدّم عبر IPC ثم استخراج `{profileId,type,id,ext,format}` داخل الخادم، وليس من حقل غير موثوق من الواجهة.
- ملف `download-queue.json` المخزن في `app.getPath('userData')` يحتفظ بالمعرّفات والمسار والمعلومات المالية للبايت فقط، ولا يحتفظ بروابط الفيديو المؤقتة أو كلمات المرور.
- عند الاستكمال بعد إعادة التشغيل، يطلب `DownloadManager` من `renewDownloadSource()` إصدار تفويض محلي جديد باستخدام بيانات المصدر الموجودة في الذاكرة بعد فك ملف الاشتراك.
- الملفات المباشرة تستخدم `.nova-part` ثم نقلًا عند الاكتمال. تدعم HTTP Range عند توفيره. HLS يستخدم FFmpeg لتجميع MKV ولا يدعم استكمال الـ MKV الجزئي.
- على إنهاء التطبيق، يحاول المدير إيقاف العمليات الجارية وتثبيت سجل الطابور قبل الإغلاق.

## نموذج الأمان

- Electron مع `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, ومنع النوافذ الخارجية والسماحات غير المصرح بها.
- الـ IPC يراجع النافذة المرسلة، وعناوين تشغيل MPV والتحويل محصورة في روابط محلية ذات تفويض مؤقت.
- HTTP API يتطلب cookie محلي + فحص Origin، مع استثناء روابط محددة عشوائية للتشغيل الخارجي/IDM؛ هذه الروابط مؤقتة ولا يجوز مشاركتها.
- تحويل مزود Xtream/M3U لا يمنح مزود المحتوى حق التعامل مع أنظمة داخلية أخرى؛ يبقى دعم مزودي LAN المحددين استثناء محدودًا.

## أولويات المرحلة الثانية

1. libmpv/وحدة Native مدمجة داخل نافذة سطح المكتب بطريقة مستقرة وملائمة للتحكم بالترجمة والمسارات.
2. قاعدة بيانات محلية وفهرسة وبحث موسع للمكتبات الضخمة دون تحميل عشرات الآلاف من العناصر إلى DOM.
3. EPG وملفات مستخدمين ونسخ احتياطي مشفر وتحديثات آمنة مع توقيع Windows.


## NOVA 4.5 — محركات الفيديو
- الوضع التلقائي يختار المشغل الداخلي للفيديو المتوافق وMPV الاختياري لبعض الامتدادات مثل MKV/TS، مع محاولة الرجوع إلى MPV عند فشل فك الترميز.
- قناة تحكم MPV المحلية عشوائية (Named Pipe على Windows)، والأوامر مسموح بها من قائمة ثابتة فقط؛ روابط البث ليست ضمن أحداث الواجهة.
- **تنبيه:** MPV يعرض الفيديو داخل نافذته الأصلية المنفصلة؛ لم ندمج سطح الفيديو داخل WebView/نافذة NOVA بعد.


## NOVA 4.9 — Playback source chooser
- `public/shared/playback-sources.js`: pure helpers, strict Arabic title/type/year checks, one-to-one episode mapping across Xtream sources.
- `public/app.js`: manual choice and opt-in verified-only fallback, no stream URL persistence in the chooser, on-demand search using existing sanitized `/api/library/search`.
- `public/nova49.css` + `#novaPlaybackSources`: RTL integrated player panel.
- Source selection does not imply guaranteed stream availability. Native MPV embed remains experimental and requires a real Windows test.
