import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Una voce della lista coach dell'admin, come serializzata da GET /coach/list (view AppUserView,
 * `@IsAdmin`, ticket 16). Solo i campi utili alla tabella di gestione (maquette 06) : mai `password`, e
 * `registrationDate` NON è garantita qui (vedi {@link AdminCoachDetail}). Nessun dato «spécialités» o
 * statistiche : il dominio non li modella (37e), non li inventiamo.
 */
export type AdminCoachItem = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  status: CoachStatus;
};

/**
 * La fiche coach dell'admin, come serializzata da GET /coach/{id} (`@IsAdmin`). Come la lista, più la
 * `registrationDate` (Date d'inscription della maquette 06b), che la lista non serve. Il «Planning de la
 * semaine» della fiche NON è nel grafo del coach : è caricato a parte da GET /course/list?coachId (34).
 */
export type AdminCoachDetail = AdminCoachItem & {
  registrationDate: string;
};

/**
 * Corpo di POST /coach (creazione di un coach da parte dell'admin, `@IsAdmin`). Il server forza
 * `status=ACTIVE`, `isAdmin=false` e la `registrationDate` (@PrePersist), e cifra la password (BCrypt). La
 * password viaggia **solo** in questa richiesta e non è mai restituita. `phoneNumber` è facoltativo : omesso
 * se vuoto, per non inviare una chiave inutile (allineato alla fixture di contratto fe-contracts, ticket 42).
 */
export type CreateCoachPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password: string;
};

/**
 * Corpo di PUT /coach/{id} (modifica anagrafica **o** transizione di stato ACTIVE↔INACTIVE). Si invia
 * l'anagrafica corrente + lo `status` desiderato ; il server preserva `email/password/registrationDate/
 * isAdmin`. Per una désactivation l'anagrafica resta invariata (rimandata identica), è il solo `status` a
 * cambiare. A differenza del membre (31), il coach **non** ha cambiato il proprio contratto 204→200 : la
 * risposta resta `204 No Content` (nessun consuntivo di cascata).
 */
export type UpdateCoachPayload = {
  id: number;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  status: CoachStatus;
};

@Injectable({ providedIn: 'root' })
export class CoachService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** La lista coach per l'admin (`@IsAdmin`). 403 se autenticato non-admin, 401 se anonimo. */
  getAdminList(): Observable<AdminCoachItem[]> {
    return this.http.get<AdminCoachItem[]>(`${this.api}/coach/list`);
  }

  /** La fiche di un coach per l'admin (`@IsAdmin`). 404 se inesistente, 403 se non-admin. */
  getAdminDetail(id: number): Observable<AdminCoachDetail> {
    return this.http.get<AdminCoachDetail>(`${this.api}/coach/${id}`);
  }

  /** Crea un coach (`@IsAdmin`) → 201 (status forzato `ACTIVE`). 403 se non-admin. */
  createCoach(payload: CreateCoachPayload): Observable<void> {
    return this.http.post<void>(`${this.api}/coach`, payload);
  }

  /**
   * Modifica un coach (`@IsAdmin`) : anagrafica o transizione di stato, stessa shape → **204 No Content**.
   * **409** su désactivation (`ACTIVE→INACTIVE`) se il coach ha **séance à venir** (ticket 16). 404 se
   * inesistente, 403 se non-admin.
   */
  updateCoach(payload: UpdateCoachPayload): Observable<void> {
    return this.http.put<void>(`${this.api}/coach/${payload.id}`, payload);
  }

  /**
   * Elimina un coach (`@IsAdmin`). 204 se ok, **409** se referenziato da vincoli FK (una séance, anche
   * passata) : in tal caso la via pulita è la désactivation (INACTIVE), non la delete fisica. 403 se non-admin.
   */
  deleteCoach(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/coach/${id}`);
  }
}
