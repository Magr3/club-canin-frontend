/**
 * Etichette e colori per lo stato dei soci (usati in lista e scheda).
 * Gli stati sono quelli del backend: ACTIVE, SUSPENDED, BANNED.
 */

/** Con Record<MemberStatus, ...> se manca uno stato TypeScript dà errore. */
export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  BANNED: 'Banni',
};

export const MEMBER_STATUS_CLASSES: Record<MemberStatus, string> = {
  ACTIVE: 'badge-active',
  SUSPENDED: 'badge-suspended',
  BANNED: 'badge-banned',
};

export function memberInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
