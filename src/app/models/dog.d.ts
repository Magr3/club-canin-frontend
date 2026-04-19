type Dog = {
  id: number;
  name: string;
  sex: Sex;
  dateOfBirth: string;
  medicalNotes?: string;
  photo?: string;
  user?: AppUser;
  breed: Breed;
  reservations: Reservation[];
}
