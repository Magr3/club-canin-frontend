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

/**
 * Una voce dello storico dei corsi di un cane, come serializzata dalla projection di GET /dog/detail/{id}
 * (ticket 33). Due stati DISTINTI, mai fusi : `courseStatus` è lo stato della séance (OPEN/COMPLETED/
 * CANCELLED), `reservationStatus` è quello della prenotazione del cane (CONFIRMED/CANCELLED). Le
 * prenotazioni CANCELLED NON sono filtrate dal backend : la storia è completa (logica del ticket 22), è
 * la fiche che le qualifica visivamente (partecipazione ≠ disdetta), non il payload che le nasconde.
 * `courseTypeName` è piatto (non `courseType.name`).
 */
export type AdminDogCourseHistoryItem = {
  courseId: number;
  date: string;
  courseTypeName: string;
  coach: { firstName: string; lastName: string };
  courseStatus: CourseStatus;
  reservationStatus: ReservationStatus;
};

/**
 * Una competenza acquisita dal cane (ADR-0005), nella projection di GET /dog/detail/{id}. È il feedback
 * del coach reso come `AcquiredSkill` — NON un commento libero : la fiche mostra queste chip al posto dei
 * «commentaires du coach» della maquette 11b (nessuna entità sostiene un commento testuale).
 */
export type AdminDogAcquiredSkill = {
  skillId: number;
  name: string;
  acquisitionDate: string;
};

/**
 * La fiche completa di un cane per l'admin, da GET /dog/detail/{id} (`@IsAdmin`, ticket 33). Estende i
 * campi della lista con `dateOfBirth`, il proprietario coi recapiti, lo storico dei corsi e le competenze
 * acquisite. **Nessun campo `puce`** (non modellato su `Dog`, la maquette 11b lo mostrava : omesso, non
 * inventato). `medicalNotes` è `null` se assente.
 */
export type AdminDogDetail = {
  id: number;
  name: string;
  breed: { name: string };
  sex: Sex;
  dateOfBirth: string;
  ageInMonths: number;
  medicalNotes: string | null;
  owner: { id: number; firstName: string; lastName: string; email: string; phoneNumber: string };
  courseHistory: AdminDogCourseHistoryItem[];
  acquiredSkills: AdminDogAcquiredSkill[];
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

  /**
   * La fiche completa di un cane per l'admin (maquette 11b, ticket 37j). `@IsAdmin` : 403 se autenticato
   * non-admin, 401 se anonimo ; 404 se l'id non esiste.
   */
  getAdminDetail(id: number): Observable<AdminDogDetail> {
    return this.http.get<AdminDogDetail>(`${this.api}/dog/detail/${id}`);
  }

  create(payload: DogPayload): Observable<Dog> {
    return this.http.post<Dog>(`${this.api}/dog`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/dog/${id}`);
  }
}
