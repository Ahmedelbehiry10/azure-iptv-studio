# Azure IPTV Studio 5.2.1 — إصلاح بناء Windows بدون إعادة تنزيل Electron

## المشكلة التي يعالجها الإصدار
نجحت جميع اختبارات 5.1.3 على Windows ثم توقف `electron-builder --win dir --x64` أثناء تنزيل Electron مجددًا بخطأ HTTP 504. لم يكن هذا فشلًا في اختبارات التطبيق.

## الإصلاح
- ضبط `build.electronDist` على `node_modules/electron/dist` لتغليف نسخة Electron المحلية المثبتة عبر حزمة npm الرسمية، بدل إعادة تنزيلها وقت بناء Windows.
- إضافة `scripts/verify-local-electron.cjs` لفحص وجود ملفات runtime وأنه Windows x64 قبل البناء، مع تنبيه واضح عند وجود تثبيت ناقص.
- اعتماد مسار بناء يبدأ من `dist/win-unpacked` ثم يصنع ZIP محمولًا من مجلد البرنامج بالكامل. إنشاء Setup اختياري ويجري بعد نجاح النسخة المحمولة.
- الحفاظ على تنزيل HLS غير المتصل ومميزات إصدار 5.2.0 وبيانات المستخدم القديمة.

## التشغيل
شغّل **BUILD_AZURE_PORTABLE_ONLY.bat** أولًا من جذر المشروع، بعد فك الضغط وتثبيت Node.js 22 LTS.

الملف التنفيذي بعد النجاح: `dist\win-unpacked\Azure IPTV Studio.exe`.

الملف المضغوط المحمول بعد النجاح: `dist\Azure IPTV Studio 5.2.1 Portable Folder.zip`.

لمن يريد Setup يمكن تشغيل `BUILD_AZURE_WINDOWS.bat`، وهو ينشئ نسخة تشغيل أولًا ثم يحاول التثبيت اختياريًا. إذا تعذر تنزيل أدوات NSIS يبقى ملف ZIP المحمول متاحًا.

## حدود التحقق
الاختبارات الآلية يمكن تنفيذها على Linux، لكنها لا تؤكد نجاح تغليف Windows أو أداء تشغيل IPTV الحقيقي. لا ننقل ملف EXE بمفرده: يجب حفظ جميع محتويات `win-unpacked`.
