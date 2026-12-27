// What the indexing says about itself, in plain words. `s` is the state of the scan; `past` holds {at,left} of the last two minutes.
export function indexReport(s, past, {label, number}) {
  const part = s.total ? 1 - Math.min(1, (s.left || 0) / s.total) : 0, unknown = (s.weak || 0) + (s.missing || 0);
  const say = (state, head, now = '', working = false) => ({state, head, now, working, part});
  if (!s.total) return say('empty', label('لا توجد عناوين بعد. أضف اشتراكا أولا.'));
  if (s.offline) return say('waiting', label('بانتظار الإنترنت، وسيتابع تلقائيا.'));
  if (s.paused) return say('waiting', label('متوقف لأن الجهاز يعمل على البطارية.'));
  if (s.left || s.active) {
    const head = (s.checked < s.total ? label('جار جلب القصص وأسماء الممثلين') : label('جار مراجعة العناوين التي لم يتم التعرف عليها…')) + ' ' + label('متبقي') + ' ' + number(s.left);
    const first = past[0], last = past.at(-1), pace = first && last.at - first.at >= 8000 ? (first.left - last.left) / (last.at - first.at) : 0;
    const minutes = pace > 0 ? Math.ceil(s.left / pace / 60000) : 0;
    return say('working', head, [s.current && label('الآن:') + ' ' + s.current, minutes && (minutes > 90 ? label('متبقي نحو') + ' ' + number(Math.round(minutes / 60)) + ' ' + label('ساعة') : label('متبقي نحو') + ' ' + number(minutes) + ' ' + label('دقيقة'))].filter(Boolean).join(' '), true);
  }
  if (!unknown) return say('done', label('اكتملت الفهرسة، وتم التعرف على كل العناوين.'));
  return say('done', label('اكتملت الفهرسة، وليست متوقفة.'), label('العناوين التي لم يتعرف عليها ناقصة الأسماء، أو تتشابه مع أعمال أخرى، أو ليست أفلاما. تعاد محاولتها تلقائيا كل أسبوعين.') + (s.key ? '' : ' ' + label('يساعد مفتاح TMDb المجاني من الإعدادات على التعرف على عناوين أكثر.')));
}
