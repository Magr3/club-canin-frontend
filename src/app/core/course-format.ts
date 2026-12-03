/** Funzioni di formattazione per le séance (orari, date, colori), condivise tra le pagine. */

export function formatTime(time: string): string {
  return time.slice(0, 5).replace(':', 'h');
}

/** Fascia d'età di un tipo di corso: "6 – 24 mois", o "6 mois et plus" se ageMax è null. */
export function ageLabel(ageMin: number, ageMax: number | null): string {
  return ageMax === null ? `${ageMin} mois et plus` : `${ageMin} – ${ageMax} mois`;
}

// Record su tutti gli stati: se ne manca uno TypeScript dà errore.
const STATUS_LABELS: Record<CourseStatus, string> = {
  OPEN: 'Ouvert',
  COMPLETED: 'Terminé',
  CANCELLED: 'Annulé',
};

const STATUS_CLASSES: Record<CourseStatus, string> = {
  OPEN: 'badge-open',
  COMPLETED: 'badge-done',
  CANCELLED: 'badge-cancelled',
};

/** Etichetta dello stato di una séance (usata anche dal coach, così una séance annullata si vede). */
export function courseStatusLabel(status: CourseStatus): string {
  return STATUS_LABELS[status];
}

export function courseStatusClass(status: CourseStatus): string {
  return STATUS_CLASSES[status];
}

/** Colore dell'occupazione: piena, quasi piena o ok. */
export function occupancyClass(confirmedCount: number, maxParticipants: number): string {
  if (confirmedCount >= maxParticipants) {
    return 'sp-full';
  }
  if (confirmedCount >= maxParticipants - 1) {
    return 'sp-low';
  }
  return 'sp-ok';
}

/** "2026-03-29" → "Sam. 29 mars" */
export function formatWeekdayShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
}

export function formatDayNumber(iso: string): string {
  return iso.slice(8, 10);
}

export function formatMonthShort(iso: string): string {
  const month = new Date(`${iso}T00:00:00`)
    .toLocaleDateString('fr-FR', { month: 'short' })
    .replace('.', '');
  return month.charAt(0).toUpperCase() + month.slice(1, 3);
}

export function formatWeekday(iso: string): string {
  const weekday = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' });
  return weekday.charAt(0).toUpperCase() + weekday.slice(1);
}

export type Variant = 'chiot' | 'educ' | 'social' | 'sport' | 'dressage' | 'adulte' | 'default';

/** Colore dal nome del tipo di corso (con un colore di default). */
export function variantOf(typeName: string): Variant {
  const n = typeName.toLowerCase();
  if (n.includes('chiot')) return 'chiot';
  if (n.includes('adulte')) return 'adulte';
  if (n.includes('éduc') || n.includes('educ')) return 'educ';
  if (n.includes('social')) return 'social';
  if (n.includes('agility') || n.includes('sport') || n.includes('parcours')) return 'sport';
  if (n.includes('dressage')) return 'dressage';
  return 'default';
}

/** Immagine di default se il tipo di corso non ne ha una. */
const DEFAULT_COURSE_TYPE_IMAGE = 'dogs/james-tiono-0dyNUybCrpY-unsplash.webp';

export function courseTypeImage(type: { image?: string }): string {
  return type.image || DEFAULT_COURSE_TYPE_IMAGE;
}
