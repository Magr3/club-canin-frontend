import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Una voce della superficie prenotazioni admin, come serializzata da GET /reservation/list (projection
 * AdminReservationItem, `@IsAdmin`, ticket 35). Mai l'entità `Reservation` nuda. `reservationStatus` è
 * l'enum reale a 2 valori : la label «Terminée» la deriva il FE da `course.date < oggi` (non è un campo).
 */
export type AdminReservationItem = {
  owner: { id: number; firstName: string; lastName: string };
  dog: { id: number; name: string; ageInMonths: number };
  course: { id: number; courseType: { name: string }; date: string; startTime: string };
  reservationStatus: ReservationStatus;
};

/** Filtri opzionali e combinabili di GET /reservation/list (assenti = nessun predicato). */
export type AdminReservationFilters = {
  courseId?: number;
  memberId?: number;
  status?: ReservationStatus;
};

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

  /**
   * La lista prenotazioni per l'admin (superficie `@IsAdmin`, ticket 35), con i filtri opzionali
   * `courseId`/`memberId`/`status`. Serve alla lista réservations (37i) e all'historique della fiche
   * adhérent (37c, filtrato per `memberId`). 403 se non-admin, 401 se anonimo.
   */
  getAdminList(filters: AdminReservationFilters = {}): Observable<AdminReservationItem[]> {
    let params = new HttpParams();
    if (filters.courseId !== undefined) {
      params = params.set('courseId', filters.courseId);
    }
    if (filters.memberId !== undefined) {
      params = params.set('memberId', filters.memberId);
    }
    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }
    return this.http.get<AdminReservationItem[]>(`${this.api}/reservation/list`, { params });
  }
}
