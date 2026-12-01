/** Display-only helpers: approved source values and receipt payloads remain unchanged. */
export function biographyPreview(text:string):{text:string;truncated:boolean;words:number} {
 const words=[...text.matchAll(/\S+/g)];
 if(words.length<=70)return {text,truncated:false,words:words.length};
 const last=words[59];
 return {text:text.slice(0,last.index!+last[0].length),truncated:true,words:words.length};
}

export function availableFromLabel(iso:string|null,fallback:string|null):string {
 if(iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
  const date=new Date(iso+'T00:00:00Z');
  if(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso)return new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date);
 }
 return fallback||'';
}

export function compactConsultingDays(source:string):string {
 const text=source.replace(/^\s*Working\s+days?:\s*/i,'').trim();
 // Conservative formatting of an exact simple shared-period pattern only.
 // Preserve complex schedules, exceptions and times verbatim after the prefix.
 const simple=/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\s+(Mornings?|Afternoons?|Evenings?)\s+(?:and|&)\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\s+(Mornings?|Afternoons?|Evenings?)\s+in\s+([^\n]+)$/i.exec(text);
 if(simple&&simple[2].toLowerCase()===simple[4].toLowerCase())return `${simple[1]} and ${simple[3]} ${simple[2].toLowerCase()} — ${simple[5]}`;
 return text;
}
