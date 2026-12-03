import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Body di creazione di un cane. Niente owner: lo prende il server dal JWT. */
export type DogPayload = {
  name: string;
  sex: Sex;
  dateOfBirth: string;
  medicalNotes?: string;
  breed: { id: number };
};

/** Riga della lista cani dell'admin (GET /dog/list). */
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
 * Una riga dello storico di un cane. Due stati diversi: courseStatus (la séance) e reservationStatus
 * (la prenotazione del cane). Anche le prenotazioni annullate sono incluse.
 */
export type AdminDogCourseHistoryItem = {
  courseId: number;
  date: string;
  courseTypeName: string;
  coach: { firstName: string; lastName: string };
  courseStatus: CourseStatus;
  reservationStatus: ReservationStatus;
};

/** Competenza acquisita dal cane (è così che il coach dà un feedback, non con un commento libero). */
export type AdminDogAcquiredSkill = {
  skillId: number;
  name: string;
  acquisitionDate: string;
};

/** Scheda completa di un cane per l'admin (GET /dog/detail/{id}). */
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

  /** I cani del socio loggato. */
  getMyDogs(): Observable<Dog[]> {
    return this.http.get<Dog[]>(`${this.api}/dog`);
  }

  /** Tutti i cani del club (solo admin). */
  getAdminList(): Observable<AdminDogItem[]> {
    return this.http.get<AdminDogItem[]>(`${this.api}/dog/list`);
  }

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
