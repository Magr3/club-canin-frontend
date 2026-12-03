/**
 * Categoria di un cane per le pagine admin (Chiot / Junior / Adulte), calcolata da ageInMonths.
 * Non è la stessa cosa di ageStage in dog-age.ts, che ha solo due livelli.
 */
export type DogCategory = 'chiot' | 'junior' | 'adulte';

export const JUNIOR_MIN_MONTHS = 5;
export const ADULTE_MIN_MONTHS = 24;

export function dogCategory(months: number | null | undefined): DogCategory {
  const m = months ?? 0;
  if (m < JUNIOR_MIN_MONTHS) return 'chiot';
  if (m < ADULTE_MIN_MONTHS) return 'junior';
  return 'adulte';
}

export const DOG_CATEGORY_LABELS: Record<DogCategory, string> = {
  chiot: 'Chiot',
  junior: 'Junior',
  adulte: 'Adulte',
};

export const DOG_CATEGORY_CLASSES: Record<DogCategory, string> = {
  chiot: 'badge-chiot',
  junior: 'badge-junior',
  adulte: 'badge-adulte',
};

export const DOG_CATEGORY_RANGES: Record<DogCategory, string> = {
  chiot: '< 5 mois',
  junior: '5 mois – 2 ans',
  adulte: '2 ans et plus',
};
