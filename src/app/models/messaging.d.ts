// Tipi della messaggistica. Le conversazioni sono tra due utenti, chi può scrivere a chi lo decide il server.

type MessagingRole = "COACH" | "MEMBER" | "ADMIN";

// Contatto in rubrica (GET /contacts). id è il recipientId di POST /messages.
type Contact = {
  id: number;
  displayName: string;
  role: MessagingRole;
};

// L'altra persona della conversazione (un admin appare sempre come "Club Canin (Administration)").
type Interlocutor = {
  displayName: string;
  role: MessagingRole;
};

// mine = l'ho inviato io.
type MessageDto = {
  id: number;
  content: string;
  sentAt: string;
  senderName: string;
  mine: boolean;
};

// Riga della lista conversazioni. hasNew = c'è un messaggio che non ho letto.
type ThreadSummary = {
  id: number;
  interlocutor: Interlocutor;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  hasNew: boolean;
};

type ThreadDetail = {
  id: number;
  interlocutor: Interlocutor;
  hasNew: boolean;
  messages: MessageDto[];
};

// Risposta di POST /messages.
type SentMessage = {
  threadId: number;
  message: MessageDto;
};
