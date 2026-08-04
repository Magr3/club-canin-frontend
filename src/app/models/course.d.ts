type Course = {
  id: number;
  date: string;
  courseStatus: CourseStatus;
  // `minParticipants` existe en base et sur l'entité backend, mais AUCUNE surface du frontend ne le lit
  // ni ne l'envoie : la `BookingPolicy` l'ignore (axe D7, seuil déclaré et jamais appliqué), donc le
  // formulaire de séance ne le collecte pas — c'est précisément le bug du ticket 38. Le déclarer ici
  // laissait croire à un champ disponible côté client (49, blocco C).
  maxParticipants: number;
  startTime: string;
  endTime: string;
  coach: Coach;
  courseType: CourseType;
  reservations: Reservation[];
}
