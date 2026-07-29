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

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Le séance animate dal coach loggato, ordinate per data/ora. Scoping dal token: 403 se non è un coach. */
  getMine(): Observable<CoachCourse[]> {
    return this.http.get<CoachCourse[]>(`${this.api}/course/mine`);
  }
}
