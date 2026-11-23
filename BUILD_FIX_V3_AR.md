# Azure IPTV Studio 5.5.0 — Electron download recovery v3

**الهدف:** معالجة حالة وجود `node_modules\electron\package.json` بدون وجود `node_modules\electron\dist\electron.exe` بسبب فشل تنزيل Electron 37.10.3.

- `RECOVER_ELECTRON_ONLY.bat`: اختبار/استعادة Electron دون تشغيل اختبارات المشروع أو بناء EXE.
- `scripts/install-windows-deps.ps1`: استخدام حزم npm الموجودة. عند الحاجة، إعادة المحاولة من GitHub الرسمي، ثم مصدر mirror موثّق بمسارين بديلين للمجلد، دون إعادة تنزيل npm كل مرة.
- استمرار دعم `electron-offline\electron-v37.10.3-win32-x64.zip` مع `SHASUMS256.txt` للتحقق قبل فك الضغط.
- إضافة اختبارات تراجع ثابتة لمسارات التنزيل وحفظ بيانات المستخدم.

**الطريقة:** شغّل `RECOVER_ELECTRON_ONLY.bat` أولًا. إذا ظهرت `[SUCCESS]`، شغّل `BUILD_AZURE_PORTABLE_ONLY.bat` لإنشاء Windows EXE. عند الفشل من جميع المصادر، استخدم الملفين الرسميين من إصدار Electron على GitHub كما هو موضح في `ELECTRON_RECOVERY_GUIDE_AR.md`.

**حدود التحقق:** الاختبارات الآلية على Linux لا تضمن الوصول إلى خدمات التنزيل من جهازك، ولم يجرِ بناء EXE على Windows في هذه البيئة.
