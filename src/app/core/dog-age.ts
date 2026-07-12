/**
 * Utility condivise per l'eta del cane, espressa in MESI (unita di dominio: le regole del CDC
 * sono in mesi). Sotto PUPPY_MAX_MONTHS il cane e considerato un "Chiot".
 */
export const PUPPY_MAX_MONTHS = 12;

/** Mesi tra una date de naissance ISO (yyyy-MM-dd) e oggi; null se assente o nel futuro. */
export function monthsSince(birthIso: string | null | undefined): number | null {
  if (!birthIso) {
    return null;
  }
  const birth = new Date(birthIso);
  const now = new Date();
  if (birth > now) {
    return null;
  }
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) {
    months -= 1;
  }
  return Math.max(0, months);
}

export function isPuppy(months: number | null | undefined): boolean {
  return (months ?? 0) < PUPPY_MAX_MONTHS;
}

/** Etichetta leggibile: "8 mois", "1 an" o "3 ans"; "—" se l'eta e ignota. */
export function formatAge(months: number | null | undefined): string {
  if (months === null || months === undefined) {
    return '—';
  }
  if (months < PUPPY_MAX_MONTHS) {
    return `${months} mois`;
  }
  const years = Math.floor(months / 12);
  return years === 1 ? '1 an' : `${years} ans`;
}

export function ageStage(months: number | null | undefined): string {
  return isPuppy(months) ? 'Chiot' : 'Adulte';
}
