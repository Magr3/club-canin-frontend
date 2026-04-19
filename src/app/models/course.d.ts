type Course = {
  id: number;
  date: string;
  courseStatus: CourseStatus;
  minParticipants: number;
  maxParticipants: number;
  startTime: string;
  endTime: string;
  coach: Coach;
  courseType: CourseType;
  reservations: Reservation[];
}
