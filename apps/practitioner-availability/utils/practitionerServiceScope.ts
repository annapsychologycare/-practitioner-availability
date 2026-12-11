// Anna, 11 December 2026: Ziggy does not offer couples sessions.
// App-only override until CRM is corrected separately; never write CRM here.
export function isZiggy(p: Record<string, any>): boolean {
  return p.id === 28 || (p.name ?? p.Full_Name ?? '').trim().toLowerCase() === 'ziggy razuki';
}
export function serviceClientTypes(p: Record<string, any>, value: any): any {
  if (!isZiggy(p)) return value;
  if (Array.isArray(value)) return value.filter(v => !/^couples?$/i.test(String(v).trim()));
  if (typeof value === 'string') return value.split(/[,;|]/).filter(v => !/^couples?$/i.test(v.trim())).join(', ').trim();
  return value;
}
export function applyServiceScope<T extends Record<string, any>>(p: T): T {
  if (!isZiggy(p)) return p;
  const next: any = {...p, accepts_couples: false};
  for (const field of ['client_types', 'clientTypes']) if (Object.hasOwn(p, field)) next[field] = serviceClientTypes(p, p[field]);
  return next;
}
export function serviceSessionEligible(p: Record<string, any>, sessionType: string): boolean {
  return !(isZiggy(p) && /^couples?$/i.test(sessionType.trim()));
}
