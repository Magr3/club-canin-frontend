import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * KPI del cruscotto admin, come serializzati da GET /admin/stats (record `AdminStats`, ticket 36).
 * I **5 campi sono sempre presenti** (mai `null`) — è un contratto: il FE non gestisce l'assenza, solo lo
 * stato di caricamento. Sono i soli indicatori con una **regola di dominio dietro** ; i blocchi «Alertes» e
 * «Activité récente» della maquette 01 restano omessi lato FE perché il dominio non li modella (37b).
 *
 * - `adherentsActifs` : # membres ACTIVE (esclude SUSPENDED/BANNED).
 * - `chiensInscrits` : # cani totali.
 * - `seancesSemaine` : # séance della settimana ISO corrente che hanno luogo (OPEN+COMPLETED, mai CANCELLED).
 *   Consuntivo di calendario (i giorni già passati sono inclusi) → etichetta «Séances / semaine», mai «à venir».
 * - `tauxRemplissage` : **frazione 0..1** (Σ CONFIRMED / Σ maxParticipants sulle séance future OPEN),
 *   `0` se il denominatore è nullo. Il FE la formatta in percentuale (`Math.round(v*100)`).
 * - `reservationsAVenir` : # prenotazioni CONFIRMED su séance future (`date >= today`).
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

  /** I KPI del club per l'admin (`@IsAdmin`). 403 se autenticato non-admin, 401 se anonimo. */
  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.api}/admin/stats`);
  }
}
