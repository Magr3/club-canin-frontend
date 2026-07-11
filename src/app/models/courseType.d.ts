type CourseType = {
  id: number;
  name: string;
  description: string;
  ageMin: number;
  ageMax: number;
  image?: string;
  requiredSkills: Skill[];
}
