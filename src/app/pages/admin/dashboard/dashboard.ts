import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminStats, AdminStatsService } from '../../../core/admin-stats.service';

/**
 * Tableau de bord admin (maquette 01_dashboard_admin), ridotto ai soli indicatori con una **regola di
 * dominio dietro** (ticket 37b) :
 * - la **riga di 5 KPI** da GET /admin/stats (ticket 36) — sempre presenti, mai `null` ;
 * - le **4 azioni rapides**, card-link verso le pagine di gestione.
 *
 * Reinterpretazione VINCOLANTE (37b) : i blocchi «Alertes à traiter» (nessuno stato pending / workflow di
 * verifica / soglia applicata) e «Activité récente» (nessuna entità activity-log) della maquette sono
 * **omessi** — nessuna UI senza un dato reale dietro, non si inventano alert. I widget «Prochaines
 * séances» / «Équipe coachs» della maquette non sono resi qui : le pagine dedicate esistono (37f/37e) e
 * la sidebar dell'`AdminLayout` ci porta in un clic. Duplicarne il contenuto sulla dashboard sarebbe una
 * **seconda superficie** per gli stessi dati, che è la ragione per cui questa pagina si tiene ai soli
 * 5 KPI di GET /admin/stats — un endpoint che aggrega, non una lista ricopiata (49, blocco C : la
 * ragione originale, «non introdurre la dipendenza da GET /course/list», non è più vera dal 37f).
 */
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class AdminDashboard {
  private readonly statsService = inject(AdminStatsService);

  readonly stats = signal<AdminStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);

  /**
   * `tauxRemplissage` (frazione 0..1) formattato come da contratto (`Math.round(v*100) + '%'`, ticket 36) :
   * percentuale entière senza espace, come la maquette ; `0` → «0%» (denominatore nullo, mai `NaN`).
   */
  readonly tauxRemplissage = computed(() => {
    const s = this.stats();
    return s ? `${Math.round(s.tauxRemplissage * 100)}%` : '';
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.statsService.getStats().subscribe({
      next: (stats) => {
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }
}
