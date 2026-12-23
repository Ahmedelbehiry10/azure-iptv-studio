// What the indexing says about itself, in plain words. `s` is the state of the scan; `past` holds {at,left} of the last two minutes.
export function indexReport(s, past, {label, number}) {
  const part = s.total ? 1 - Math.min(1, (s.left || 0) / s.total) : 0, unknown = (s.weak || 0) + (s.missing || 0);
  const say = (state, head, now = '', working = false) => ({state, head, now, working, part});
  if (!s.total) return say('empty', label('لسه مفيش عناوين. أضف اشتراك الأول.'));
  if (s.offline) return say('waiting', label('مستني الإنترنت، وهيكمّل لوحده.'));
  if (s.paused) return say('waiting', label('واقف عشان الجهاز على البطارية.'));
  if (s.left || s.active) {
    const head = (s.checked < s.total ? label('بيجيب القصص وأسماء الممثلين') : label('بيراجع العناوين اللي ما اتعرّفش عليها…')) + ' · ' + label('فاضل') + ' ' + number(s.left);
    const first = past[0], last = past.at(-1), pace = first && last.at - first.at >= 8000 ? (first.left - last.left) / (last.at - first.at) : 0;
    const minutes = pace > 0 ? Math.ceil(s.left / pace / 60000) : 0;
    return say('working', head, [s.current && label('دلوقتي:') + ' ' + s.current, minutes && (minutes > 90 ? label('باقي حوالي') + ' ' + number(Math.round(minutes / 60)) + ' ' + label('ساعة') : label('باقي حوالي') + ' ' + number(minutes) + ' ' + label('دقيقة'))].filter(Boolean).join(' · '), true);
  }
  if (!unknown) return say('done', label('الفهرسة خلصت، وكل العناوين اتعرفت.'));
  return say('done', label('الفهرسة خلصت، مش واقفة.'), label('العناوين اللي ما اتعرفش عليها أساميها ناقصة، أو في كذا عمل بنفس الاسم، أو مش أفلام أصلاً. بيجرّبها تاني لوحده كل أسبوعين.') + (s.key ? '' : ' ' + label('مفتاح TMDb المجاني من الإعدادات بيعرّفه على عناوين أكتر.')));
}
