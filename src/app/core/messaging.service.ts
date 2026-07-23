import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Accès à la messagerie sécurisée à répertoire (Contratto API 08b). Aucune matrice répliquée côté
 * client : on fait confiance à GET /contacts (déjà filtré) et on gère le 403 de POST /messages pour
 * les cas limite. Le JWT est ajouté par l'interceptor ; l'expéditeur est toujours déduit du token.
 * En cas de rejet, le backend renvoie { message } en français : la UI l'affiche tel quel.
 */
@Injectable({ providedIn: 'root' })
export class MessagingService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Ma rubrique « Nouvelle conversation » : contacts autorisés (filtrés par la matrice + RGPD). */
  getContacts(): Observable<Contact[]> {
    return this.http.get<Contact[]>(`${this.api}/contacts`);
  }

  /** Mes conversations (scoping par token), triées par dernier message décroissant. */
  getThreads(): Observable<ThreadSummary[]> {
    return this.http.get<ThreadSummary[]>(`${this.api}/thread`);
  }

  /**
   * Premier envoi vers un destinataire : get-or-create du thread + sauvegarde du message (atomique).
   * C'est ainsi que naît une conversation. Renvoie { threadId, message } → naviguer vers le fil.
   */
  sendToRecipient(recipientId: number, content: string): Observable<SentMessage> {
    return this.http.post<SentMessage>(`${this.api}/messages`, { recipientId, content });
  }

  /** Lit un fil et ses messages. Effet de bord : marque le thread comme lu (azzera hasNew). Endpoint du polling. */
  getThread(id: number): Observable<ThreadDetail> {
    return this.http.get<ThreadDetail>(`${this.api}/thread/${id}`);
  }

  /** Envoi d'un message dans un fil déjà ouvert (messages suivants). */
  postMessage(id: number, content: string): Observable<MessageDto> {
    return this.http.post<MessageDto>(`${this.api}/thread/${id}/message`, { content });
  }
}
