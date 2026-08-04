import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Le référentiel des **races** (`GET /breed/list`).
 *
 * Existe pour une seule raison : `ajout-chien` était la **dernière page à injecter `HttpClient`
 * directement** (ticket 49, blocco C). L'appel marchait, mais il plaçait une URL d'API dans une page,
 * hors du seul endroit où le reste de l'application les tient — `core/` —, donc hors de portée de la
 * fixture `fe-contracts/paths.txt` qui garde les chemins appelés par le frontend (ticket 48).
 *
 * Pourquoi un service à part et non une méthode de `DogService` : `/breed/list` est le référentiel des
 * races, pas une surface du chien. `DogService` expose `/dog*` ; y greffer `/breed/list` brouillerait la
 * correspondance « un service = une ressource » sur laquelle `paths.txt` est écrit. Même découpage que
 * `CourseTypeService`, créé au bloc B pour le référentiel des types de cours.
 */
@Injectable({ providedIn: 'root' })
export class BreedService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Les races du référentiel, pour le select du formulaire d'ajout d'un chien. */
  getBreeds(): Observable<Breed[]> {
    return this.http.get<Breed[]>(`${this.api}/breed/list`);
  }
}
