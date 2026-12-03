import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Riga della lista prenotazioni dell'admin (GET /reservation/list).
 * Gli stati sono solo CONFIRMED e CANCELLED: "Terminée" lo calcola la pagina dalla data.
 */
export type AdminReservationItem = {
  owner: { id: number; firstName: string; lastName: string };
  dog: { id: number; name: string; ageInMonths: number };
  course: { id: number; courseType: { name: string }; date: string; startTime: string };
  reservationStatus: ReservationStatus;
};

/** Filtri opzionali di GET /reservation/list. */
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
   * Prenota una séance per un proprio cane. Niente owner: lo prende il server dal token.
   * Se la prenotazione è rifiutata il backend manda un { message } in francese da mostrare così com'è.
   */
  create(courseId: number, dogId: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.api}/reservation`, {
      course: { id: courseId },
      dog: { id: dogId },
    });
  }

  /** Tutte le prenotazioni del socio loggato. */
  getMine(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.api}/reservation`);
  }

  /** Prossime prenotazioni CONFIRMED, per la dashboard. */
  getUpcoming(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.api}/reservation/upcoming`);
  }

  /** Una prenotazione con anche il coach del corso (serve per "Contacter le coach"). */
  getDetail(courseId: number, dogId: number): Observable<Reservation> {
    return this.http.get<Reservation>(`${this.api}/reservation/${courseId}/${dogId}`);
  }

  /** Annulla una prenotazione (la riga resta, passa a CANCELLED). 204, oppure 403/404. */
  cancel(courseId: number, dogId: number): Observable<void> {
    return this.http.post<void>(`${this.api}/reservation/${courseId}/${dogId}/cancel`, null);
  }

  /** Lista prenotazioni per l'admin, con filtri opzionali. */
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
