import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Payload di creazione di un cane. L'owner NON e mai inviato: lo ricava il server dal JWT. */
export type DogPayload = {
  name: string;
  sex: Sex;
  dateOfBirth: string;
  medicalNotes?: string;
  breed: { id: number };
};

@Injectable({ providedIn: 'root' })
export class DogService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** I soli cani del proprietario loggato (scoping lato server dal token). */
  getMyDogs(): Observable<Dog[]> {
    return this.http.get<Dog[]>(`${this.api}/dog`);
  }

  create(payload: DogPayload): Observable<Dog> {
    return this.http.post<Dog>(`${this.api}/dog`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/dog/${id}`);
  }
}
