import { memberInitials } from './member-format';

/**
 * Etichette e colori per lo stato dei coach (usati in lista e scheda).
 * Un coach può essere solo ACTIVE o INACTIVE.
 */

/** Con Record<CoachStatus, ...> se manca uno stato TypeScript dà errore. */
export const COACH_STATUS_LABELS: Record<CoachStatus, string> = {
  ACTIVE: 'Actif',
  INACTIVE: 'Inactif',
};

export const COACH_STATUS_CLASSES: Record<CoachStatus, string> = {
  ACTIVE: 'badge-active',
  INACTIVE: 'badge-inactive',
};

export const coachInitials = memberInitials;
