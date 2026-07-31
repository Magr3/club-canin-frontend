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
}
