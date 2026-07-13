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
}
