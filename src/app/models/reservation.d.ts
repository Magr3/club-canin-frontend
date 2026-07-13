// Chiave composta della prenotazione: (courseId, dogId) — un cane per séance.
type ReservationKey = {
  courseId: number;
  dogId: number;
}

// Conforme al Contratto API 05a (POST/GET /reservation). Nota: nelle risposte `course` e `dog`
// arrivano in forma RIDOTTA (course: id/date/startTime/endTime/courseType{id,name,description};
// dog: id/name) — sono qui tipizzati con Course/Dog completi, di cui costituiscono un sottoinsieme:
// leggere solo i campi garantiti dal contratto.
type Reservation = {
  id: ReservationKey;
  course: Course;
  dog: Dog;
  reservationStatus: ReservationStatus;
  madeAt: string;
  comment?: string;
}
