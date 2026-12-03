type Course = {
  id: number;
  date: string;
  courseStatus: CourseStatus;
  // minParticipants esiste nel backend ma il frontend non lo usa, quindi non è dichiarato qui.
  maxParticipants: number;
  startTime: string;
  endTime: string;
  coach: Coach;
  courseType: CourseType;
  reservations: Reservation[];
}
