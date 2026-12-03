import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Lista delle razze (GET /breed/list). Prima la pagina ajout-chien chiamava HttpClient direttamente:
 * ora tutte le chiamate HTTP sono nei service di core/.
 */
@Injectable({ providedIn: 'root' })
export class BreedService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getBreeds(): Observable<Breed[]> {
    return this.http.get<Breed[]>(`${this.api}/breed/list`);
  }
}
