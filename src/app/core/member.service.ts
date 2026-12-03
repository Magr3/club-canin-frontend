import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Profilo del socio loggato (GET /member/me). */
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

/** Campi modificabili con PUT /member/me. */
export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  photo?: string;
};

/** Riga della lista soci dell'admin (GET /member/list). Il numero di cani si calcola da GET /dog/list. */
export type AdminMemberItem = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  registrationDate: string;
  memberStatus: MemberStatus;
};

/** Scheda socio: stessi campi della lista. Cani e prenotazioni si caricano a parte. */
export type AdminMemberDetail = AdminMemberItem;

/** Body di POST /member. Il server mette isAdmin=false e memberStatus=ACTIVE e fa l'hash della password. */
export type CreateMemberPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password: string;
};

/** Body di PUT /member/{id}: dati del socio + il memberStatus voluto (per sospendere si cambia solo lo stato). */
export type UpdateMemberPayload = {
  id: number;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  memberStatus: MemberStatus;
};

/** Risposta di PUT /member/{id}: nuovo stato e numero di prenotazioni annullate. */
export type MemberUpdateResult = {
  id: number;
  memberStatus: MemberStatus;
  cancelledReservations: number;
};

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getMe(): Observable<MemberProfile> {
    return this.http.get<MemberProfile>(`${this.api}/member/me`);
  }

  /** Risponde 204 senza body: per avere i dati aggiornati bisogna rifare la GET. */
  updateMe(payload: UpdateProfileRequest): Observable<void> {
    return this.http.put<void>(`${this.api}/member/me`, payload);
  }

  getAdminList(): Observable<AdminMemberItem[]> {
    return this.http.get<AdminMemberItem[]>(`${this.api}/member/list`);
  }

  getAdminDetail(id: number): Observable<AdminMemberDetail> {
    return this.http.get<AdminMemberDetail>(`${this.api}/member/${id}`);
  }

  /** 201 se ok, 409 se l'email esiste già. */
  createMember(payload: CreateMemberPayload): Observable<void> {
    return this.http.post<void>(`${this.api}/member`, payload);
  }

  /** Modifica un socio (dati o stato). Restituisce quante prenotazioni sono state annullate. */
  updateMember(payload: UpdateMemberPayload): Observable<MemberUpdateResult> {
    return this.http.put<MemberUpdateResult>(`${this.api}/member/${payload.id}`, payload);
  }

  /** Elimina un socio. 409 se ha cani o prenotazioni: in quel caso meglio bannarlo. */
  deleteMember(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/member/${id}`);
  }
}
