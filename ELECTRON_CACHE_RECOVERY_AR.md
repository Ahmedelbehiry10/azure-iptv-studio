# Infinity Studio — إصلاح استخراج Electron من الكاش

## لماذا كان التحميل ينجح لكن Electron يظل غير موجود؟

هناك عطل موثق في بعض تركيبات Electron مع Node.js 26.1+ وNode.js 24.16+ في أداة استخراج ZIP المعتمدة على `extract-zip`. قد ينتهي سكربت التثبيت دون خطأ رغم عدم استخراج `electron.exe` كاملاً؛ هذا يتفق مع سجل التنزيل بنسبة 100% ثم عدم وجود ملفات التشغيل. راجع: https://github.com/electron/electron/issues/51619 و https://github.com/electron/electron/issues/51623.

## التشغيل — مرة واحدة، بلا تنزيل جديد

1. اقفل كل عمليات Infinity Studio/Electron.
2. انسخ ملفات التصحيح إلى مجلد المشروع الحالي (مع الاحتفاظ ببنية `scripts`). لا تمسح `node_modules` ولا مجلد المستخدم.
3. افتح `REPAIR_ELECTRON_FROM_CACHE.bat`؛ يبحث في `%LOCALAPPDATA%\electron\Cache` عن أرشيف `electron-v45.5.0-win32-x64.zip` الذي نُزّل سابقًا.
4. إذا ظهر `[SUCCESS]` شغّل `BUILD_AZURE_PORTABLE_ONLY.bat`.

السكربت الجديد يستخدم مستخرج ZIP المدمج في Windows/.NET، لا مستخرج npm. يفحص بنية الأرشيف، وبصمة PE لمعمارية Windows x64، ومجموعة ملفات التشغيل، وتطابق رقم الإصدار قبل اعتماد `node_modules\electron\dist`. لا يعدّل اشتراكاتك أو بيانات المشاهدة.

إذا لم يجد ملف ZIP في الكاش سيظهر `[NOT FOUND]` بوضوح **من دون إعادة محاولة التنزيل**. في الحالة دي استخدم Node.js 22 LTS لتشغيل البناء، أو وفر الأرشيف الرسمي وملف `SHASUMS256.txt` في `electron-offline` للتحقق من البصمة قبل الاستخراج.

ملحوظة: الاعتماد على ZIP في كاش `@electron/get` يستند إلى الأرشيف الذي خزّنه محمّل Electron بعد التحقق؛ أما ZIP الذي يضعه المستخدم يدويًا فلا يُقبل إلا مع ملف بصمات الإصدار الرسمي. لا توجد عملية بناء EXE تم التحقق منها على Windows في بيئة الإنشاء الحالية.
