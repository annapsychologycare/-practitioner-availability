// Shared by filtering and the staff-only result explanation. Preserve the
// qualification distinctions; a missing listing is not a treatment exclusion.
export function matchesPresentation(value: unknown, selected: string): boolean {
  const text = (value == null ? '' : typeof value === 'string' ? value : Array.isArray(value) ? value.join(' ') : String(value)).toLowerCase();
  return text.includes(selected.toLowerCase());
}

// Anna-confirmed 8 Dec 2026; independent of intake/availability eligibility.
export const IFS_CERTIFIED_PRACTITIONERS = ['Dr Krista De Castella', 'Niloo Danaei', 'Brigid Blanckenberg', 'Ruby Bouhadana'] as const;

export function matchesModality(value: unknown, selected: string, practitionerName?: string): boolean {
  const entries: string[] = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,\n]/).map(s => s.trim()).filter(Boolean) : [];
  const isIFS = (s: string) => /\binternal family systems\b|\bifs\b/i.test(s);
  if (isIFS(selected) && /\bcertified\b|\bcertification\b/i.test(selected) &&
      !IFS_CERTIFIED_PRACTITIONERS.some(name => name === practitionerName)) return false;
  if (entries.some(m => m.toLowerCase() === selected.toLowerCase())) return true;
  // Never collapse IFS training levels into the family name: doing so made an
  // Informed listing satisfy the Level 1 Certified filter and its explanation.
  if (isIFS(selected)) {
    const tier = (s: string) => {
      const text = s.toLowerCase();
      if (/\binformed\b/.test(text)) return 'informed';
      const level = text.match(/\blevel[\s-]*(\d+)\b/)?.[1];
      return [level ? `level-${level}` : '', /\bcertified\b|\bcertification\b/.test(text) ? 'certified' : ''].filter(Boolean).join('-');
    };
    const required = tier(selected);
    return entries.some(m => isIFS(m) && (!required || tier(m) === required || (required === 'certified' && /certified$/.test(tier(m)))));
  }
  const key = selected.toLowerCase()
    .replace(/^emdr.*/, 'eye movement')
    .replace(/^humanistic.*/, 'humanistic')
    .replace(/^trauma-informed.*/, 'trauma')
    .replace(/^intensive short.term dynamic.*/, 'intensive short');
  return key.length > 15 && entries.join(' ').toLowerCase().includes(key);
}

export function selectedCriteriaBreakdown(value: unknown, selected: string[], matches: (value: unknown, selected: string) => boolean) {
  return {
    matched: selected.filter(item => matches(value, item)),
    notListed: selected.filter(item => !matches(value, item)),
    total: selected.length,
  };
}
