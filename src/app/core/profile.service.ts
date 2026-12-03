import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Profilo per tutti i ruoli (GET/PUT /profile/me). Contiene il ruolo ma non lo stato (sospeso, inattivo). */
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

/** Campi modificabili con PUT /profile/me. */
export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  photo?: string;
};

/** La password attuale la controlla il server (403 se sbagliata). */
export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getMe(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(`${this.api}/profile/me`);
  }

  /** Risponde 204 senza body: per avere i dati aggiornati bisogna rifare la GET. */
  updateMe(payload: UpdateProfileRequest): Observable<void> {
    return this.http.put<void>(`${this.api}/profile/me`, payload);
  }

  /** 204 se ok, 403 se la password attuale è sbagliata. */
  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.api}/profile/me/password`, payload);
  }
}
