import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Profilo self-service generico (GET/PUT /profile/me, ticket 17), condiviso da tutti i ruoli.
 * A differenza di GET /member/me (che espone `memberStatus`), qui il discriminante è `role`:
 * lo stato amministrativo (coach INACTIVE, membre SUSPENDED) NON è esposto — di proposito, per non
 * decidere caso per caso cosa restituire per ogni ruolo. Il profilo personale resta leggibile e
 * scrivibile indipendentemente dallo stato (la 403 sul PUT riguarda solo il membre SUSPENDED, lato BE).
 */
export type ProfileResponse = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  photo?: string | null;
  registrationDate: string;
  isAdmin: boolean;
  role: MessagingRole;
};

/** I soli campi modificabili via PUT /profile/me. email/role/status/password sono ignorati dal server. */
export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  photo?: string;
};

/** Cambio password: la verifica di `currentPassword` è lato server (403 se errata, senza dire quale campo). */
export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Il proprio profilo (scoping lato server dal token). */
  getMe(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(`${this.api}/profile/me`);
  }

  /** Aggiorna il proprio profilo. Risponde 204 senza corpo: chi chiama deve ri-GET per rinfrescare. */
  updateMe(payload: UpdateProfileRequest): Observable<void> {
    return this.http.put<void>(`${this.api}/profile/me`, payload);
  }

  /** Cambio password. 204 successo; 403 se `currentPassword` errata; 401 anonimo. */
  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.api}/profile/me/password`, payload);
  }
}
