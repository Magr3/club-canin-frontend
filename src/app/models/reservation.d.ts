// Chiave della prenotazione: (courseId, dogId), un cane per séance.
type ReservationKey = {
  courseId: number;
  dogId: number;
}

// Nelle risposte course e dog arrivano incompleti: usare solo i campi che il backend manda davvero.
type Reservation = {
  id: ReservationKey;
  course: Course;
  dog: Dog;
  reservationStatus: ReservationStatus;
  madeAt: string;
  comment?: string;
}
