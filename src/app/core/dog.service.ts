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

/**
 * Una voce della superficie cani admin, come serializzata da GET /dog/list (projection AdminDogItem,
 * `@IsAdmin`, ticket 33). Mai l'entità `Dog` nuda : solo i campi della maquette 11 + il proprietario per
 * il collegamento alla fiche adhérent. `medicalNotes` è `null` (serializzato) se assente.
 */
export type AdminDogItem = {
  id: number;
  name: string;
  breed: { name: string };
  sex: Sex;
  ageInMonths: number;
  medicalNotes: string | null;
  owner: { id: number; firstName: string; lastName: string };
};

@Injectable({ providedIn: 'root' })
export class DogService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** I soli cani del proprietario loggato (scoping lato server dal token). */
  getMyDogs(): Observable<Dog[]> {
    return this.http.get<Dog[]>(`${this.api}/dog`);
  }

  /**
   * Tutti i cani del club per l'admin (superficie separata dallo scoping owner, ticket 33). L'admin li
   * conta per proprietario (lista adhérents 37c) o li filtra per owner (card «Chiens» della fiche 37c).
   * `@IsAdmin` : 403 se autenticato non-admin, 401 se anonimo.
   */
  getAdminList(): Observable<AdminDogItem[]> {
    return this.http.get<AdminDogItem[]>(`${this.api}/dog/list`);
  }

  create(payload: DogPayload): Observable<Dog> {
    return this.http.post<Dog>(`${this.api}/dog`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/dog/${id}`);
  }
}
