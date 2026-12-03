import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * KPI della dashboard admin (GET /admin/stats). I 5 campi ci sono sempre.
 * tauxRemplissage è tra 0 e 1: la percentuale la calcola la pagina.
 */
export type AdminStats = {
  adherentsActifs: number;
  chiensInscrits: number;
  seancesSemaine: number;
  tauxRemplissage: number;
  reservationsAVenir: number;
};

@Injectable({ providedIn: 'root' })
export class AdminStatsService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.api}/admin/stats`);
  }
}
