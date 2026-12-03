import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminStats, AdminStatsService } from '../../../core/admin-stats.service';

/** Dashboard admin: 5 KPI da GET /admin/stats e 4 link rapidi verso le pagine di gestione. */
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

  /** tauxRemplissage (0..1) in percentuale: Math.round(v*100) + '%'. */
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
