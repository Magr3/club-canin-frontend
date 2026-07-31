/**
 * Formattazioni condivise per gli adhérents lato admin (liste 37c + fiche 37c). Un'unica sorgente della
 * mappatura stato → etichetta/colore, così le due pagine non divergono.
 *
 * ⚠️ Mappatura VINCOLANTE (ticket 37c) : la maquette 02/08 usa «Actif / En attente / Inactif», ma il
 * dominio ha `MemberStatus = ACTIVE / SUSPENDED / BANNED`. Si usa SEMPRE l'enum reale — «En attente» non
 * esiste (nessuno stato pending) e «Inactif» è lo stato del coach, non del membre.
 */

/** Esaustivo su MemberStatus : ogni stato non gestito diventa un errore di compilazione. */
export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  BANNED: 'Banni',
};

/** Classe couleur del badge di stato (definita nello scss delle pagine adhérents). */
export const MEMBER_STATUS_CLASSES: Record<MemberStatus, string> = {
  ACTIVE: 'badge-active',
  SUSPENDED: 'badge-suspended',
  BANNED: 'badge-banned',
};

/** Iniziali per l'avatar (prima lettera di prénom + nom, maiuscole). */
export function memberInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
