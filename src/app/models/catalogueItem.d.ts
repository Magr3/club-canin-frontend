// Séance nel catalogo (GET /course/catalogue): solo i posti liberi, nessun dato dei partecipanti.

type CatalogueCourseType = {
  id: number;
  name: string;
  description: string;
  ageMin: number;
  ageMax: number | null;
  image?: string;
};

type CatalogueCoach = {
  id: number;
  firstName: string;
  lastName: string;
};

type CatalogueItem = {
  id: number;
  date: string; // "2026-04-15"
  startTime: string; // "09:00:00"
  endTime: string; // "10:00:00"
  courseStatus: CourseStatus;
  maxParticipants: number;
  freePlaces: number;
  courseType: CatalogueCourseType;
  coach: CatalogueCoach;
};
