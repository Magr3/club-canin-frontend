import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Le competenze (Skill) : catalogo pubblico e loro validazione da parte del coach. La validazione non è
 * un commento libero (ADR-0005) ma la creazione di un `AcquiredSkill` — l'associazione «questo cane a
 * questa data ha acquisito questa competenza». Il coach è dedotto dal token lato server : non si invia mai
 * nel body (verrebbe ignorato).
 */
@Injectable({ providedIn: 'root' })
export class SkillService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /**
   * Catalogo pubblico delle competenze, per popolare la scelta di validazione.
   *
   * Il path è `/skill/list`, non `/skill` : `/skill` esiste lato backend ma **solo per `POST`** (CRUD
   * referenziale admin), quindi una `GET` su di esso torna **405**, non 404 — misurato a runtime nel
   * ticket 48. L'errore qui è inghiottito dal chiamante (`seance.ts`), perciò il difetto si manifestava
   * come un menu di validazione **sempre vuoto e silenzioso**.
   */
  getCatalog(): Observable<Skill[]> {
    return this.http.get<Skill[]>(`${this.api}/skill/list`);
  }

  /**
   * Valida una competenza per un cane (POST /acquired-skill). 201 → creata ; 403 → cane fuori dalle proprie
   * séance / coach inattivo ; 409 → coppia (cane, competenza) già esistente. `coach` omesso : viene dal token.
   */
  validate(dogId: number, skillId: number, acquisitionDate: string): Observable<unknown> {
    return this.http.post(`${this.api}/acquired-skill`, {
      dog: { id: dogId },
      skill: { id: skillId },
      acquisitionDate,
    });
  }
}
