// Deliberately manual, ephemeral display fields. Never read intake/clinical records.
export const CLIENT_PERSONAL_NOTE_LIMIT = 1000;
export const INTAKE_CONTACT_NAME_LIMIT = 100;

export function intakeContactFirstName(displayName: string): string {
  // Skip common titles, not the first real given name; preserve hyphens/apostrophes.
  const name = displayName.slice(0, INTAKE_CONTACT_NAME_LIMIT).trim();
  if (!name || name.includes('@') || /https?:|[<>]/i.test(name)) return '';
  const parts = name.split(/\s+/);
  while (parts.length && /^(?:dr|mr|mrs|ms|miss|mx|prof|professor)\.?$/i.test(parts[0])) parts.shift();
  const first = parts[0] || '';
  return /\p{L}/u.test(first) ? first : '';
}

export function clientPersonalNoteText(message: string): string {
  return message.slice(0, CLIENT_PERSONAL_NOTE_LIMIT).replace(/\r\n?/g, '\n').trim();
}
