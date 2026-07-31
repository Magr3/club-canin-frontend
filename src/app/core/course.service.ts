import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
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

/**
 * Una séance nella vista di gestione dell'admin, come serializzata da GET /course/list (ticket 34).
 * Rispetto a CoachCourse espone anche il coach titolare (per la colonna «Coach» della lista admin) e
 * copre séance passate e future, in ogni stato. Nessun dato dei partecipanti/proprietari.
 */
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

/**
 * Un tipo di corso nella lista referenziale (GET /course-type/list, pubblico): la sola forma utile alle
 * card «Types de cours» — nome e tranche d'âge. `ageMax` è `null` per i type senza limite superiore.
 */
export type AdminCourseTypeItem = {
  id: number;
  name: string;
  ageMin: number;
  ageMax: number | null;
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

/**
 * Un coach nella lista referenziale d'assegnazione (GET /coach/list, `@IsAdmin`, ticket 16). `status`
 * distingue gli assegnabili (`ACTIVE`) dai disattivati (`INACTIVE`) : il form del planning popola il select
 * coi soli `ACTIVE` — un `INACTIVE` assegnato lato server risponde 422.
 */
export type CoachOption = {
  id: number;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE';
};

/**
 * Il payload di pianificazione di una séance (POST /course, PUT /course/{id}). `courseType` e `coach` sono
 * riferimenti per id ; il `courseStatus` in pianificazione è ristretto a `OPEN`/`COMPLETED` (l'annullamento
 * — cascata del 30 — è deferito al 37h). In modifica il server preserva `courseType`.
 */
export type CoursePayload = {
  courseType: { id: number };
  coach: { id: number };
  date: string;
  startTime: string;
  endTime: string;
  maxParticipants: number;
  courseStatus: CourseStatus;
};

/**
 * La risposta di POST/PUT /course (contratto 34/30) : lo stato risultante e il numero di prenotazioni
 * annullate a cascata (`0` per un update non-annullante ; ≠ 0 solo per l'annullamento del 37h).
 */
export type CourseMutationResult = {
  id: number;
  courseStatus: CourseStatus;
  cancelledReservations: number;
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

  /**
   * Tutte le séance nella vista di gestione dell'admin (passate e future, ogni stato), ordinate per
   * data/ora decrescente dal server. Con `coachId` restringe al planning di quel coach (fiche coach, 37e) :
   * tutte le sue séance, passate e future, ogni stato. ADMIN: 403 se autenticato non-admin, 401 se anonimo.
   */
  getAdminList(filters: { coachId?: number } = {}): Observable<AdminCourseItem[]> {
    let params = new HttpParams();
    if (filters.coachId !== undefined) {
      params = params.set('coachId', filters.coachId);
    }
    return this.http.get<AdminCourseItem[]>(`${this.api}/course/list`, { params });
  }

  /** I tipi di corso referenziali (endpoint pubblico), per le card «Types de cours». */
  getTypes(): Observable<AdminCourseTypeItem[]> {
    return this.http.get<AdminCourseTypeItem[]>(`${this.api}/course-type/list`);
  }

  /** I coach assegnabili (referenziale admin). Il chiamante filtra i `status == 'ACTIVE'`. 403 se non-admin. */
  getCoaches(): Observable<CoachOption[]> {
    return this.http.get<CoachOption[]>(`${this.api}/coach/list`);
  }

  /** Crea una séance (POST /course → 201). 422 se il coach è `INACTIVE`, 403 se non-admin. */
  createCourse(payload: CoursePayload): Observable<CourseMutationResult> {
    return this.http.post<CourseMutationResult>(`${this.api}/course`, payload);
  }

  /**
   * Modifica una séance (PUT /course/{id} → 200). Il server preserva `courseType` ; qui non si annulla
   * (`courseStatus` resta `OPEN`/`COMPLETED`), quindi `cancelledReservations` è sempre `0`. 422 su coach
   * `INACTIVE`.
   */
  updateCourse(id: number, payload: CoursePayload): Observable<CourseMutationResult> {
    return this.http.put<CourseMutationResult>(`${this.api}/course/${id}`, { id, ...payload });
  }

  /**
   * Annulla una séance con la sua cascata (PUT /course/{id} con `courseStatus=CANCELLED` → 200, ticket 30).
   * A differenza di {@link updateCourse}, `cancelledReservations` può essere ≠ 0 : è il numero di prenotazioni
   * `CONFIRMED` portate a `CANCELLED` da questa chiamata. Il body riusa i campi della séance già in lista
   * (nessun `GET /course/{id}` singolo). La guardia usa la data **persistita** : 409 se la séance è già passata
   * (`ApiError`), 404 se inesistente, 403 se non-admin.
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
