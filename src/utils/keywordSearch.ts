import { matchesModality } from './selectedCriteria';

// Keywords are staff-only search state, never added to practitioner/client data.
export const normalizeKeyword = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
const list = (v: unknown): string[] => Array.isArray(v) ? v.filter(x => typeof x === 'string') : typeof v === 'string' ? v.split(/[,;\n]/).map(x => x.trim()).filter(Boolean) : [];
export function keywordKey(s: string): string {
  if (/\bifs\b|internal family systems/i.test(s)) {
    const level = s.match(/level[ -]*(\d+)/i)?.[1];
    return ['ifs', /informed/i.test(s) ? 'informed' : [level ? `level ${level}` : '', /certified|certification/i.test(s) ? 'certified' : ''].filter(Boolean).join(' ') || 'general'].join(' ');
  }
  // Collapse plain acronym/full-name duplicates, never distinct tier labels.
  if (!/informed|certif|level/i.test(s)) {
    for (const [key, pattern] of [
      ['emdr', /^(?:emdr|eye movement desensiti[sz]ation and reprocessing(?: \(emdr\))?)$/i],
      ['cbt', /^(?:cbt|cognitive behavio[u]?ral therapy(?: \(cbt\))?)$/i],
      ['act', /^(?:act|acceptance and commitment therapy(?: \(act\))?)$/i],
      ['dbt', /^(?:dbt|dialectical behavio[u]?r therapy(?: \(dbt\))?)$/i],
    ] as const) if (pattern.test(s.trim())) return key;
  }
  return normalizeKeyword(s);
}
export function parseKeywords(value: string): string[] {
  const seen = new Set<string>();
  return value.split(',').map(s => s.trim()).filter(s => { const k = keywordKey(s); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}
function searchableEntries(p: any): string[] {
  // Deliberately exclude bios, alerts, client notes, DOB/age, hours and fees.
  return [p.name, p.title, ...list(p.therapist_type), ...list(p.presentations), ...list(p.modalities), ...list(p.style), ...list(p.languages), ...list(p.religions_groups)].filter(Boolean);
}
export function matchesKeyword(p: any, term: string): boolean {
  if (/\bifs\b|internal family systems/i.test(term)) {
    const remainder=normalizeKeyword(term).replace(/\b(internal|family|systems|ifs|parts|work|informed|level|certified|certification|\d+)\b/g,'').trim();
    if (remainder || (/informed/i.test(term)&&/certif/i.test(term))) return false;
    return matchesModality(p.modalities, term, p.name);
  }
  const wanted = normalizeKeyword(term);
  if (!wanted) return false;
  const words = wanted.split(' ');
  return searchableEntries(p).some(raw => {
    const text = normalizeKeyword(raw);
    // An exact explicitly negative label is searchable as that label, not as
    // an affirmative certification request (e.g. Schema Informed, not ISST).
    if (text === wanted && /\bnot\b|\bnon certified\b|\buncertified\b/.test(wanted)) return true;
    // Never let a negative or informed listing substantiate certification.
    if (/\bcertified\b|\bcertification\b/.test(wanted) && /\binformed\b|\bnot\b|\bnon certified\b|\buncertified\b/.test(text)) return false;
    // All words must occur in ONE actual listing, not anywhere across a profile.
    // Allows reordered canonical labels (e.g. childhood trauma), not ANY-word OR.
    const tokens = text.split(' ');
    return words.every(w => tokens.includes(w));
  });
}
export function keywordBreakdown(p: any, value: string) {
  const terms = parseKeywords(value);
  return { matched: terms.filter(t => matchesKeyword(p, t)), notListed: terms.filter(t => !matchesKeyword(p, t)), total: terms.length };
}
export function buildKeywordSuggestions(practitioners: any[], canonical: string[] = []): string[] {
  const seen = new Set<string>();
  return [...canonical, ...practitioners.flatMap(searchableEntries)].filter(s => {
    const key = keywordKey(s);
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  }).sort((a,b) => a.localeCompare(b));
}
export function suggestKeywords(options: string[], draft: string, selected: string[]): string[] {
  const words = normalizeKeyword(draft).split(' ').filter(Boolean);
  if (!words.length) return [];
  const keys = new Set(selected.map(keywordKey));
  return options.filter(s => !keys.has(keywordKey(s)) && words.every(w => normalizeKeyword(s).includes(w)))
    .sort((a,b) => Number(normalizeKeyword(b).startsWith(normalizeKeyword(draft))) - Number(normalizeKeyword(a).startsWith(normalizeKeyword(draft))) || a.localeCompare(b)).slice(0,8);
}
