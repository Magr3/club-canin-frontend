import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Una séance del planning del coach, come serializzata da GET /course/mine (projection CoachCourseItem,
 * ticket 18). Nessun dato dei partecipanti/proprietari: solo l'occupazione aggregata (confirmedCount).
 */
export type CoachCourse = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  courseStatus: CourseStatus;
  courseType: { id: number; name: string };
  confirmedCount: number;
  maxParticipants: number;
};

/** Una competenza già validata di un cane, come proiettata in ParticipantView (skillId + nome). */
export type ParticipantSkill = {
  skillId: number;
  name: string;
};

/**
 * Un partecipante di una séance, projection RGPD di GET /course/{id}/participants (ticket 19) : le sole
 * informazioni utili al coach sul terreno. `medicalNotes` è `null` se assente ; `owner` espone solo di che
 * identificare il proprietario e avviare la messaggeria (nessun recapito).
 */
export type SeanceParticipant = {
  dogId: number;
  name: string;
  sex: Sex;
  ageInMonths: number;
  breed: { name: string };
  medicalNotes: string | null;
  owner: { id: number; firstName: string; lastName: string };
  acquiredSkills: ParticipantSkill[];
};

/** Scheda séance : intestazione (data, type, occupazione) + i partecipanti (GET /course/{id}/participants). */
export type SeanceParticipants = {
  id: number;
  date: string;
  courseType: { id: number; name: string };
  confirmedCount: number;
  maxParticipants: number;
  participants: SeanceParticipant[];
};

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Le séance animate dal coach loggato, ordinate per data/ora. Scoping dal token: 403 se non è un coach. */
  getMine(): Observable<CoachCourse[]> {
    return this.http.get<CoachCourse[]>(`${this.api}/course/mine`);
  }

  /**
   * I partecipanti di una séance del coach titolare (scheda séance). 403 se non è il coach titolare, 404 se
   * la séance non esiste (l'esistenza è verificata prima della titolarità, come per le prenotazioni).
   */
  getParticipants(id: number): Observable<SeanceParticipants> {
    return this.http.get<SeanceParticipants>(`${this.api}/course/${id}/participants`);
  }
}
