import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Le référentiel public des **types de cours** (`GET /course-type/list`, `permitAll`).
 *
 * C'est tout ce que la vitrine sait d'un cours : `name`, `description`, la tranche d'âge en mois
 * (`ageMin`/`ageMax`, `ageMax` nullable) et une image. Ni tarif, ni durée, ni capacité — **la durée et
 * la capacité sont des attributs de la SÉANCE** (`Course.startTime/endTime/maxParticipants`), pas du
 * type : deux séances du même type peuvent avoir des horaires et des places différents. Le catalogue
 * est la seule surface qui peut les afficher, séance par séance.
 *
 * `CourseService.getTypes()` lit le même endpoint mais dans une forme réduite (id/nom/âge) taillée pour
 * les selects de l'admin ; la vitrine a besoin de la description et de l'image, d'où ce service.
 */
@Injectable({ providedIn: 'root' })
export class CourseTypeService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Les types de cours du référentiel (aucun token : endpoint public). */
  getTypes(): Observable<CourseType[]> {
    return this.http.get<CourseType[]>(`${this.api}/course-type/list`);
  }
}
