// Tipi della messagistica a rubrica (Contratto API 08b). Conversazioni a coppia di utenti,
// senza legame con corsi/prenotazioni: chi puoi contattare lo decide il server (matrice + RGPD).

// Ruolo dell'interlocutore/contatto, così come lo espone il server.
type MessagingRole = "COACH" | "MEMBER" | "ADMIN";

// Voce della rubrica «Nouvelle conversation» (GET /contacts). L'`id` è quello da passare come
// `recipientId` a POST /messages; per l'Administration è l'id dell'admin canonico.
type Contact = {
  id: number;
  displayName: string;
  role: MessagingRole;
};

// L'altro capo di una conversazione, sempre mascherato lato server (mai il nome reale di un admin).
type Interlocutor = {
  displayName: string;
  role: MessagingRole;
};

// Un messaggio, così come lo restituisce il server. `mine` = l'ho inviato io (dal token).
type MessageDto = {
  id: number;
  content: string;
  sentAt: string;
  senderName: string;
  mine: boolean;
};

// Riga della lista conversazioni (GET /thread), ordinata per lastMessageAt decrescente.
// `hasNew` = c'è un ultimo messaggio non ancora «letto» da me. Aprire il thread lo azzera.
type ThreadSummary = {
  id: number;
  interlocutor: Interlocutor;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  hasNew: boolean;
};

// Il thread completo con i suoi messaggi (GET /thread/{id}), ordinati per sentAt crescente.
type ThreadDetail = {
  id: number;
  interlocutor: Interlocutor;
  hasNew: boolean;
  messages: MessageDto[];
};

// Risposta di POST /messages: il thread (get-or-create) e il primo messaggio, in un colpo solo.
type SentMessage = {
  threadId: number;
  message: MessageDto;
};
