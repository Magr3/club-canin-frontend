import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Riga della lista coach dell'admin (GET /coach/list). */
export type AdminCoachItem = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  status: CoachStatus;
};

/** Scheda coach (GET /coach/{id}). Il planning si carica a parte da GET /course/list?coachId=. */
export type AdminCoachDetail = AdminCoachItem & {
  registrationDate: string;
};

/** Body di POST /coach. Lo stato, isAdmin e la data li mette il server. phoneNumber si omette se vuoto. */
export type CreateCoachPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password: string;
};

/** Body di PUT /coach/{id}: dati del coach + lo status voluto. Risponde 204. */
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

  getAdminList(): Observable<AdminCoachItem[]> {
    return this.http.get<AdminCoachItem[]>(`${this.api}/coach/list`);
  }

  getAdminDetail(id: number): Observable<AdminCoachDetail> {
    return this.http.get<AdminCoachDetail>(`${this.api}/coach/${id}`);
  }

  createCoach(payload: CreateCoachPayload): Observable<void> {
    return this.http.post<void>(`${this.api}/coach`, payload);
  }

  /** Modifica un coach (dati o stato). 409 se lo si disattiva e ha séance future. */
  updateCoach(payload: UpdateCoachPayload): Observable<void> {
    return this.http.put<void>(`${this.api}/coach/${payload.id}`, payload);
  }

  /** Elimina un coach. 409 se ha delle séance (anche passate): in quel caso si disattiva. */
  deleteCoach(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/coach/${id}`);
  }
}
