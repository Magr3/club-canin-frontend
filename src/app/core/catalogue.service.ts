import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Catalogo pubblico delle séance (nessun token: endpoint pubblico). */
  getCatalogue(): Observable<CatalogueItem[]> {
    return this.http.get<CatalogueItem[]>(`${this.api}/course/catalogue`);
  }
}
