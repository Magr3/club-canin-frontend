import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Tipi di corso (GET /course-type/list, pubblico).
 * Durata e posti non sono qui: dipendono dalla singola séance.
 */
@Injectable({ providedIn: 'root' })
export class CourseTypeService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getTypes(): Observable<CourseType[]> {
    return this.http.get<CourseType[]>(`${this.api}/course-type/list`);
  }
}
