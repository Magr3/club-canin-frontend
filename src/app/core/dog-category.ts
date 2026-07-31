/**
 * Catégorie d'affichage d'un chien pour la surface admin chiens (maquette 11 « Chiots / Juniors /
 * Adultes », ticket 37j). C'est une DÉRIVATION VISUELLE de `ageInMonths`, pas un champ d'entité — le
 * backend délègue explicitement ce calcul au FE (projection AdminDogItem du ticket 33).
 *
 * ⚠️ Distincte de `ageStage` (dog-age.ts) : celui-ci est le *stade* de dominio à deux paliers
 * (Chiot < 12 mois / Adulte), fondé sur la règle CDC des cuccioli (`PUPPY_MAX_MONTHS`) et utilisé dans le
 * badge d'âge de la fiche adhérent. La *catégorie* ici a trois paliers et des seuils de maquette (5 et
 * 24 mois) : on ne réutilise donc PAS `ageStage`, pour ne pas confondre deux découpages différents.
 * Le palier « Chiot < 5 mois » recoupe la fascia CDC « École du chiot » (glossario : « < 5 mois »).
 */
export type DogCategory = 'chiot' | 'junior' | 'adulte';

/** Sous ce nombre de mois → Chiot (fascia « École du chiot » du CDC). */
export const JUNIOR_MIN_MONTHS = 5;
/** À partir de ce nombre de mois (2 ans) → Adulte. */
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

/** Tranche d'âge lisible du palier, pour le libellé de la fiche (« Chiot (< 5 mois) », maquette 11b). */
export const DOG_CATEGORY_RANGES: Record<DogCategory, string> = {
  chiot: '< 5 mois',
  junior: '5 mois – 2 ans',
  adulte: '2 ans et plus',
};
