type AcquiredSkillKey = {
  dogId: number;
  skillId: number;
}

type AcquiredSkill = {
  id: AcquiredSkillKey;
  dog: Dog;
  skill: Skill;
  coach: Coach;
  acquisitionDate: string;
}