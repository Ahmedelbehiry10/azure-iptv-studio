export function discoveryIntent(input){
  const raw=String(input||'').trim(),norm=raw.normalize('NFKC').replace(/[\u064b-\u065f\u0670]/g,'');
  const asks=/(?:رشح|ترشح|اقترح|تقترح|توصي|recommend|suggest|recomiend|recommand|conseill|consigli)/i.test(norm);
  const kind=/(مسلسل|مسلسلات|سلسلة|series|série|show\b)/i.test(norm)?'series':/(فيلم|فيلك|افلام|أفلام|movie|film|película)/i.test(norm)?'movie':'all';
  const text=norm.replace(/^(?:(?:ممكن|لو سمحت|من فضلك|عاوز|عايز|أريد|اريد|أنا|انا|بتدور|بدور|ابحث|أبحث|بتكلم|رشحلي|رشّحلي|رشح لي|رشح لى|رشح|ترشحلي|اقترحلي|اقترح لي|اقترح|شيء|حاجة|عن|على|لي|ليا|فيلك|فيلم|أفلام|افلام|مسلسل|مسلسلات|بيحكي|بيحكى|يحكي|بيتكلم|بيتكلموا|قصته|بتحكي|بيكون|كده|إنه|انه|فيه)\s+)+/i,'').replace(/^(?:(?:please|can|you|suggest|recommend|me|a|an|the|movie|film|series|show|about|where)\s+)+/i,'').trim();
  return {text:text||norm,type:kind,recommend:asks,descriptive:asks||norm.split(/\s+/).length>=3};
}
