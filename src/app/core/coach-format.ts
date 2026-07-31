import { memberInitials } from './member-format';

/**
 * Formattazioni condivise per i coach lato admin (liste 37e + fiche 37e). Un'unica sorgente della
 * mappatura stato → etichetta/colore, così le due pagine non divergono.
 *
 * ⚠️ Mappatura VINCOLANTE (ticket 37e) : lo stato reale è `CoachStatus = ACTIVE / INACTIVE` (badge «Actif»/
 * «Inactif»). Il coach NON conosce SUSPENDED/BANNED (categorie del membre) : quelle etichette non compaiono.
 */

/** Esaustivo su CoachStatus : ogni stato non gestito diventa un errore di compilazione. */
export const COACH_STATUS_LABELS: Record<CoachStatus, string> = {
  ACTIVE: 'Actif',
  INACTIVE: 'Inactif',
};

/** Classe couleur del badge di stato (definita nello scss delle pagine coach). */
export const COACH_STATUS_CLASSES: Record<CoachStatus, string> = {
  ACTIVE: 'badge-active',
  INACTIVE: 'badge-inactive',
};

/** Iniziali per l'avatar : logica generica (prima lettera prénom + nom), condivisa con gli adhérents. */
export const coachInitials = memberInitials;
