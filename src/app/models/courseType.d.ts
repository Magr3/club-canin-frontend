type CourseType = {
  id: number;
  name: string;
  description: string;
  ageMin: number;
  /**
   * Borne haute de la tranche d'âge, EN MOIS, `null` quand le type n'en a pas (« Adulte » : 24 mois et
   * plus). Le backend la sérialise nullable (CourseType.ageMax, colonne age_max sans NOT NULL) ; ce type
   * la déclarait `number`, et le mensonge se voyait à l'écran : « 24 — null ans » sur la page d'accueil.
   */
  ageMax: number | null;
  image?: string;
  requiredSkills: Skill[];
}
