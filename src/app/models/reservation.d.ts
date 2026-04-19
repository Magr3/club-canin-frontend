type ReservationKey = {
  courseId: number;
  dogId: number;
}

type Reservation = {
  id: ReservationKey;
  course: Course;
  dog: Dog;
  reservationStatus: ReservationStatus;
  madeAt: string;
  comment?: string;
}
