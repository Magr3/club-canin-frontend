import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Messaggistica. Le regole su chi può scrivere a chi sono solo nel backend:
 * qui uso la lista di GET /contacts e mostro i messaggi di errore del server così come arrivano.
 */
@Injectable({ providedIn: 'root' })
export class MessagingService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Persone a cui posso scrivere. */
  getContacts(): Observable<Contact[]> {
    return this.http.get<Contact[]>(`${this.api}/contacts`);
  }

  /** Le mie conversazioni, dalla più recente. */
  getThreads(): Observable<ThreadSummary[]> {
    return this.http.get<ThreadSummary[]>(`${this.api}/thread`);
  }

  /** Primo messaggio: crea la conversazione se non esiste. Restituisce threadId e messaggio. */
  sendToRecipient(recipientId: number, content: string): Observable<SentMessage> {
    return this.http.post<SentMessage>(`${this.api}/messages`, { recipientId, content });
  }

  /** Legge una conversazione e la segna come letta. Usato anche dal polling. */
  getThread(id: number): Observable<ThreadDetail> {
    return this.http.get<ThreadDetail>(`${this.api}/thread/${id}`);
  }

  /** Messaggio in una conversazione già aperta. */
  postMessage(id: number, content: string): Observable<MessageDto> {
    return this.http.post<MessageDto>(`${this.api}/thread/${id}/message`, { content });
  }
}
