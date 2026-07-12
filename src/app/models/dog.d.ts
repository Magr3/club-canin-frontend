type Dog = {
  id: number;
  name: string;
  sex: Sex;
  dateOfBirth: string;
  ageInMonths?: number;
  medicalNotes?: string;
  photo?: string;
  owner?: Member;
  breed: Breed;
  reservations: Reservation[];
}
