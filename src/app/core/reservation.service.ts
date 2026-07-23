import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /**
   * Crea una prenotazione per una séance e un proprio cane.
   * L'owner NON è mai inviato: lo ricava il server dal token (come per DogService.create).
   * In caso di rifiuto il backend risponde con { message } (già in francese): la UI lo mostra così com'è.
   */
  create(courseId: number, dogId: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.api}/reservation`, {
      course: { id: courseId },
      dog: { id: dogId },
    });
  }

  /**
   * Le sole prenotazioni del proprietario loggato (tutti gli stati, CONFIRMED e CANCELLED),
   * ordinate lato server per data/ora del corso. Base per il dashboard (07) e la lista annullabile (06b).
   */
  getMine(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.api}/reservation`);
  }

  /**
   * Le prossime prenotazioni del proprietario per il dashboard (07): solo future
   * (`course.date ≥ oggi`) e CONFIRMED, ordinate lato server per data/ora crescente.
   * Sottoinsieme filtrato di getMine(); il feed «upcoming» non contiene passate né annullate.
   */
  getUpcoming(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.api}/reservation/upcoming`);
  }

  /**
   * Legge una singola prenotazione del proprietario loggato (payload Detail): a differenza di
   * getMine() qui `course.coach` è presente. Serve alla scorciatoia «Contacter le coach» (08b) per
   * ricavare il `course.coach.id` da usare come destinatario. Scoping dal token: 403 se non è tua,
   * 404 se inesistente, 401 senza token.
   */
  getDetail(courseId: number, dogId: number): Observable<Reservation> {
    return this.http.get<Reservation>(`${this.api}/reservation/${courseId}/${dogId}`);
  }

  /**
   * Annulla una propria prenotazione: verbo di dominio esplicito (NON una DELETE fisica), la riga
   * sopravvive come traccia del fatto e transita a CANCELLED. Il proprietario è ricavato dal token.
   * Idempotente: annullare una già CANCELLED è un no-op (204). Nessun body: gli id sono nel path.
   * Success: 204 No Content. Errori: 403 (non tua), 404 (inesistente), 401 (senza token).
   */
  cancel(courseId: number, dogId: number): Observable<void> {
    return this.http.post<void>(`${this.api}/reservation/${courseId}/${dogId}/cancel`, null);
  }
}
