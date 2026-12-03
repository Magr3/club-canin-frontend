type CourseType = {
  id: number;
  name: string;
  description: string;
  ageMin: number;
  /** Età massima in mesi, null se non c'è limite (es. Adulte). */
  ageMax: number | null;
  image?: string;
  requiredSkills: Skill[];
}
