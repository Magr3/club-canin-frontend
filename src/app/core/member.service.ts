import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Profilo del membre loggato, come serializzato da GET /member/me (view AppUserView, senza dogs). */
export type MemberProfile = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  photo?: string | null;
  registrationDate: string;
  isAdmin: boolean;
  memberStatus: MemberStatus;
};

/** I soli campi modificabili via PUT /member/me. email/status/password NON sono qui: il server li ignora. */
export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  photo?: string;
};

/**
 * Una voce della lista adhérents dell'admin, come serializzata da GET /member/list (view AppUserView,
 * `@IsAdmin`). Solo i campi utili alla tabella di gestione (maquette 02) : mai `password`. Il conteggio
 * cani NON è qui — si deriva client-side dalla superficie cani admin (ticket 33, GET /dog/list).
 */
export type AdminMemberItem = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  registrationDate: string;
  memberStatus: MemberStatus;
};

/**
 * La fiche adhérent dell'admin, come serializzata da GET /member/{id} (`@IsAdmin`). Stessi campi della
 * lista : cani e storico prenotazioni della fiche (maquette 08) sono caricati a parte dalle superfici
 * admin dei ticket 33 (GET /dog/list) e 35 (GET /reservation/list?memberId), non dal grafo del membre.
 */
export type AdminMemberDetail = AdminMemberItem;

/**
 * Corpo di POST /member (creazione di un adhérent da parte dell'admin, `@IsAdmin`). Il server forza
 * `id=null`, `isAdmin=false`, `memberStatus=ACTIVE` e cifra la password (BCrypt) : il socio nasce sempre
 * propriétaire attivo. La password viaggia **solo** in questa richiesta e non è mai restituita dal server.
 */
export type CreateMemberPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password: string;
};

/**
 * Corpo di PUT /member/{id} (modifica anagrafica **o** sospensione/ban/riattivazione). Si invia
 * l'anagrafica corrente + il `memberStatus` desiderato ; il server preserva `email/password/
 * registrationDate/isAdmin`. Per una sanzione l'anagrafica resta invariata (rimandata identica), è il
 * solo `memberStatus` a cambiare.
 */
export type UpdateMemberPayload = {
  id: number;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  memberStatus: MemberStatus;
};

/**
 * Risposta data-minimized di PUT /member/{id} (record dedicato `MemberUpdateResult`, mai il grafo
 * `Member`). `cancelledReservations` è il **consuntivo reale** delle prenotazioni future annullate dalla
 * cascata (ticket 31) : 0 per una modifica anagrafica o una riattivazione, > 0 possibile per una sanzione.
 */
export type MemberUpdateResult = {
  id: number;
  memberStatus: MemberStatus;
  cancelledReservations: number;
};

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Profilo del membre loggato (scoping lato server dal token). */
  getMe(): Observable<MemberProfile> {
    return this.http.get<MemberProfile>(`${this.api}/member/me`);
  }

  /** Aggiorna il proprio profilo. Risponde 204 senza corpo: chi chiama deve ri-GET per rinfrescare. */
  updateMe(payload: UpdateProfileRequest): Observable<void> {
    return this.http.put<void>(`${this.api}/member/me`, payload);
  }

  /** La lista adhérents per l'admin (`@IsAdmin`). 403 se autenticato non-admin, 401 se anonimo. */
  getAdminList(): Observable<AdminMemberItem[]> {
    return this.http.get<AdminMemberItem[]>(`${this.api}/member/list`);
  }

  /** La fiche di un adhérent per l'admin (`@IsAdmin`). 404 se inesistente, 403 se non-admin. */
  getAdminDetail(id: number): Observable<AdminMemberDetail> {
    return this.http.get<AdminMemberDetail>(`${this.api}/member/${id}`);
  }

  /** Crea un adhérent (`@IsAdmin`). 201 se ok, 409 se l'email esiste già, 403 se non-admin. */
  createMember(payload: CreateMemberPayload): Observable<void> {
    return this.http.post<void>(`${this.api}/member`, payload);
  }

  /**
   * Modifica un adhérent (`@IsAdmin`) : anagrafica o sanzione, stessa shape. Restituisce il consuntivo
   * reale delle prenotazioni annullate (`cancelledReservations`, ticket 31). 404 se inesistente, 403 se
   * non-admin.
   */
  updateMember(payload: UpdateMemberPayload): Observable<MemberUpdateResult> {
    return this.http.put<MemberUpdateResult>(`${this.api}/member/${payload.id}`, payload);
  }

  /**
   * Elimina un adhérent (`@IsAdmin`). 204 se ok, **409** se referenziato da vincoli FK (cani/prenotazioni)
   * : in tal caso la via pulita è il ban, non la delete fisica. 403 se non-admin.
   */
  deleteMember(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/member/${id}`);
  }
}
