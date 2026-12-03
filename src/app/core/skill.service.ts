import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Competenze: catalogo e validazione da parte del coach (POST /acquired-skill).
 * Il coach lo prende il server dal token.
 */
@Injectable({ providedIn: 'root' })
export class SkillService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /**
   * Il path è /skill/list: /skill esiste solo per POST, quindi una GET dava 405
   * e il menu del coach restava vuoto.
   */
  getCatalog(): Observable<Skill[]> {
    return this.http.get<Skill[]>(`${this.api}/skill/list`);
  }

  /**
   * Valida una competenza per un cane. 201 ok, 403 cane non seguito dal coach o coach inattivo, 409 già validata.
   * Coach e data non si mandano: li mette il server.
   */
  validate(dogId: number, skillId: number): Observable<unknown> {
    return this.http.post(`${this.api}/acquired-skill`, {
      dog: { id: dogId },
      skill: { id: skillId },
    });
  }
}
