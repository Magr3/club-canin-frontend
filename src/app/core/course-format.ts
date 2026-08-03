/**
 * Formattazioni condivise per le séance (charte graphique: orari alla francese, date leggibili).
 * Estratte per evitare la duplicazione tra le pagine che mostrano un corso (catalogue, reservation,
 * confirmation), sul modello di dog-age.ts.
 */

/** "09:00:00" → "09h00". */
export function formatTime(time: string): string {
  return time.slice(0, 5).replace(':', 'h');
}

/**
 * Tranche d'âge d'un type de cours : «6 – 24 mois», ou «6 mois et plus» quand `ageMax` est `null` (pas de
 * limite supérieure). Unica sorgente della formattazione, condivisa dalla lista séance admin (cartes «Types
 * de cours») e dal formulaire de planification (age-preview en lecture seule).
 */
export function ageLabel(ageMin: number, ageMax: number | null): string {
  return ageMax === null ? `${ageMin} mois et plus` : `${ageMin} – ${ageMax} mois`;
}

// Esaustivo su CourseStatus (models/enums.d.ts, allineato all'enum backend dopo ADR-0004): niente FULL —
// la pienezza è un fatto derivato dall'occupazione, non uno stato. Tipizzare sull'unione completa rende
// ogni stato non gestito un errore di compilazione.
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

/**
 * Libellé de l'état d'une séance. Vit ici — et non dans la seule liste admin qui le portait — parce que le
 * planning et le tableau de bord du coach en ont besoin aussi : ils affichaient `confirmedCount` sans jamais
 * rendre `courseStatus`, si bien qu'une séance ANNULÉE se présentait comme une séance normale « 0/4 inscrits ».
 */
export function courseStatusLabel(status: CourseStatus): string {
  return STATUS_LABELS[status];
}

/** Classe de badge correspondante (même charte que la liste des séances admin). */
export function courseStatusClass(status: CourseStatus): string {
  return STATUS_CLASSES[status];
}

/**
 * Classe couleur de l'occupation d'une séance : complet (sp-full), presque complet (sp-low), sinon
 * sp-ok. Partagée par le tableau de bord et le planning du coach (mêmes seuils, même charte).
 */
export function occupancyClass(confirmedCount: number, maxParticipants: number): string {
  if (confirmedCount >= maxParticipants) {
    return 'sp-full';
  }
  if (confirmedCount >= maxParticipants - 1) {
    return 'sp-low';
  }
  return 'sp-ok';
}

/**
 * "2026-03-29" → "Sam. 29 mars" (jour abrégé + jour + mois, sans année, première lettre en majuscule).
 * Format de ligne des tableaux de gestion : partagé par la liste séance admin et l'historique de la fiche
 * adhérent (unique source de la recette, évite la duplication).
 */
export function formatWeekdayShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
}

/** "2026-04-15" → "Mercredi 15 avril 2026" (première lettre en majuscule). */
export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
}

/** "2026-08-01" → "01" (numéro du jour pour la pastille date). */
export function formatDayNumber(iso: string): string {
  return iso.slice(8, 10);
}

/** "2026-08-01" → "Aoû" (mois abrégé français, 3 lettres capitalisées). */
export function formatMonthShort(iso: string): string {
  const month = new Date(`${iso}T00:00:00`)
    .toLocaleDateString('fr-FR', { month: 'short' })
    .replace('.', '');
  return month.charAt(0).toUpperCase() + month.slice(1, 3);
}

/** "2026-08-01" → "Samedi" (jour de la semaine capitalisé). */
export function formatWeekday(iso: string): string {
  const weekday = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' });
  return weekday.charAt(0).toUpperCase() + weekday.slice(1);
}

/** Variante colore del tipo di corso (classi CSS per pastille/blocchi), sul modello delle maquette. */
export type Variant = 'chiot' | 'educ' | 'social' | 'sport' | 'dressage' | 'adulte' | 'default';

/**
 * Deduce la variante colore dal nome del tipo di corso (fallback neutro). Condivisa dal catalogue public
 * e dalla lista séance admin: unica sorgente della corrispondenza nome → colore.
 */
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

/** Image de repli quand le type de cours n'en porte pas (`image` est optionnel côté backend). */
const DEFAULT_COURSE_TYPE_IMAGE = 'dogs/james-tiono-0dyNUybCrpY-unsplash.webp';

/**
 * Illustration d'un type de cours : la sienne, ou l'image de repli. Partagée par les deux surfaces
 * publiques qui rendent le référentiel — la section « Un programme adapté à chaque âge » de l'accueil
 * et la page « Nos cours ».
 */
export function courseTypeImage(type: { image?: string }): string {
  return type.image || DEFAULT_COURSE_TYPE_IMAGE;
}
