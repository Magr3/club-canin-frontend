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
}
