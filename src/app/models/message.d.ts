type Message = {
  id: number;
  content: string;
  isRead: boolean;
  sentAt: string;
  sender: AppUser;
  receiver: AppUser;
}
