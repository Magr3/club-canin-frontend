import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Séance nel planning del coach (GET /course/mine). Solo il numero di iscritti, nessun dato dei partecipanti. */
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

/** Séance nella lista admin (GET /course/list): passate e future, con il coach. */
export type AdminCourseItem = {
  id: number;
  courseType: { id: number; name: string };
  date: string;
  startTime: string;
  endTime: string;
  coach: { id: number; firstName: string; lastName: string };
  confirmedCount: number;
  maxParticipants: number;
  courseStatus: CourseStatus;
};

/** Tipo di corso per le card "Types de cours". ageMax è null se non c'è limite. */
export type AdminCourseTypeItem = {
  id: number;
  name: string;
  ageMin: number;
  ageMax: number | null;
};

export type ParticipantSkill = {
  skillId: number;
  name: string;
};

/** Partecipante di una séance (GET /course/{id}/participants). Del proprietario solo id e nome. */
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

export type SeanceParticipants = {
  id: number;
  date: string;
  courseType: { id: number; name: string };
  confirmedCount: number;
  maxParticipants: number;
  participants: SeanceParticipant[];
};

/** Coach nel select del form. Si mostrano solo gli ACTIVE (con un INACTIVE il server risponde 422). */
export type CoachOption = {
  id: number;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE';
};

/** Body di POST /course e PUT /course/{id}. In modifica il server non cambia courseType. */
export type CoursePayload = {
  courseType: { id: number };
  coach: { id: number };
  date: string;
  startTime: string;
  endTime: string;
  maxParticipants: number;
  courseStatus: CourseStatus;
};

/** Risposta di POST/PUT /course: stato e numero di prenotazioni annullate. */
export type CourseMutationResult = {
  id: number;
  courseStatus: CourseStatus;
  cancelledReservations: number;
};

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getMine(): Observable<CoachCourse[]> {
    return this.http.get<CoachCourse[]>(`${this.api}/course/mine`);
  }

  getParticipants(id: number): Observable<SeanceParticipants> {
    return this.http.get<SeanceParticipants>(`${this.api}/course/${id}/participants`);
  }

  /** Tutte le séance per l'admin. Con coachId solo quelle di quel coach. */
  getAdminList(filters: { coachId?: number } = {}): Observable<AdminCourseItem[]> {
    let params = new HttpParams();
    if (filters.coachId !== undefined) {
      params = params.set('coachId', filters.coachId);
    }
    return this.http.get<AdminCourseItem[]>(`${this.api}/course/list`, { params });
  }

  getTypes(): Observable<AdminCourseTypeItem[]> {
    return this.http.get<AdminCourseTypeItem[]>(`${this.api}/course-type/list`);
  }

  getCoaches(): Observable<CoachOption[]> {
    return this.http.get<CoachOption[]>(`${this.api}/coach/list`);
  }

  createCourse(payload: CoursePayload): Observable<CourseMutationResult> {
    return this.http.post<CourseMutationResult>(`${this.api}/course`, payload);
  }

  /** Modifica una séance. Qui non si annulla, quindi cancelledReservations è sempre 0. */
  updateCourse(id: number, payload: CoursePayload): Observable<CourseMutationResult> {
    return this.http.put<CourseMutationResult>(`${this.api}/course/${id}`, { id, ...payload });
  }

  /**
   * Annulla una séance (PUT con courseStatus=CANCELLED). Le prenotazioni confermate vengono annullate
   * e la risposta dice quante. 409 se la séance è già passata.
   */
  cancelCourse(course: AdminCourseItem): Observable<CourseMutationResult> {
    return this.http.put<CourseMutationResult>(`${this.api}/course/${course.id}`, {
      id: course.id,
      courseType: { id: course.courseType.id },
      coach: { id: course.coach.id },
      date: course.date,
      startTime: course.startTime,
      endTime: course.endTime,
      maxParticipants: course.maxParticipants,
      courseStatus: 'CANCELLED',
    });
  }
}
