type AppUser = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password?: string;
  photo?: string;
  registrationDate: string;
  isAdmin: boolean;
  sentMessages: Message[];
  receivedMessages: Message[];
}
