import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CatalogueService } from '../../../core/catalogue.service';
import { AuthService } from '../../../core/auth.service';

/** Variante colore del blocco corso (classi CSS cb-*), sul modello della maquette catalogue-cours. */
type Variant = 'chiot' | 'educ' | 'social' | 'sport' | 'dressage' | 'adulte' | 'default';

/** Séance raggruppate per giorno (vista « Liste »). */
type Day = { date: string; label: string; items: CatalogueItem[] };

/** Voce di legenda: un tipo di corso presente nel catalogo con la sua variante colore. */
type LegendEntry = { name: string; variant: Variant };

const STATUS_LABELS: Record<CourseStatus, string> = {
  OPEN: 'Ouvert',
  FULL: 'Complet',
  COMPLETED: 'Terminé',
  CANCELLED: 'Annulé',
};

/** Deduce la variante colore dal nome del tipo di corso (fallback neutro). */
function variantOf(typeName: string): Variant {
  const n = typeName.toLowerCase();
  if (n.includes('chiot')) return 'chiot';
  if (n.includes('adulte')) return 'adulte';
  if (n.includes('éduc') || n.includes('educ')) return 'educ';
  if (n.includes('social')) return 'social';
  if (n.includes('agility') || n.includes('sport') || n.includes('parcours')) return 'sport';
  if (n.includes('dressage')) return 'dressage';
  return 'default';
}

/**
 * Catalogue public des séances (vue « Liste » groupée par jour).
 * Consultable sans connexion. Aucune donnée de participant n'est exposée — seulement le nombre de places.
 * Langage visuel repris de la maquette Maquette/user/catalogue-cours.html.
 */
@Component({
  selector: 'app-catalogue',
  imports: [],
  templateUrl: './catalogue.html',
  styleUrl: './catalogue.scss',
})
export class Catalogue {
  private readonly catalogueService = inject(CatalogueService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly items = signal<CatalogueItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  /** Séance triées par date puis heure de début (les plus proches d'abord). */
  private readonly sorted = computed(() =>
    [...this.items()].sort((a, b) =>
      `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`),
    ),
  );

  /** Séance groupées par jour, dans l'ordre chronologique. */
  readonly days = computed<Day[]>(() => {
    const groups = new Map<string, CatalogueItem[]>();
    for (const item of this.sorted()) {
      (groups.get(item.date) ?? groups.set(item.date, []).get(item.date)!).push(item);
    }
    return [...groups].map(([date, items]) => ({
      date,
      label: this.capitalize(this.formatDay(date)),
      items,
    }));
  });

  /** Légende : les types présents dans le catalogue, sans doublon. */
  readonly legend = computed<LegendEntry[]>(() => {
    const seen = new Map<string, LegendEntry>();
    for (const item of this.sorted()) {
      const name = item.courseType.name;
      if (!seen.has(name)) seen.set(name, { name, variant: variantOf(name) });
    }
    return [...seen.values()];
  });

  readonly totalSeances = computed(() => this.items().length);
  readonly totalFreePlaces = computed(() =>
    this.items().reduce((sum, i) => (this.isBookable(i) ? sum + i.freePlaces : sum), 0),
  );
  readonly nextSeanceLabel = computed(() => {
    const next = this.sorted().find((i) => this.isBookable(i));
    return next ? this.capitalize(this.formatDay(next.date)) : '—';
  });

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.catalogueService.getCatalogue().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger le catalogue. Veuillez réessayer.');
        this.loading.set(false);
      },
    });
  }

  retry(): void {
    this.load();
  }

  variant(item: CatalogueItem): Variant {
    return variantOf(item.courseType.name);
  }

  statusLabel(item: CatalogueItem): string {
    return STATUS_LABELS[item.courseStatus];
  }

  isBookable(item: CatalogueItem): boolean {
    return item.courseStatus === 'OPEN' && item.freePlaces > 0;
  }

  coachName(item: CatalogueItem): string {
    return `${item.coach.firstName} ${item.coach.lastName}`;
  }

  /** "09:00:00" → "09h00". */
  formatTime(time: string): string {
    return time.slice(0, 5).replace(':', 'h');
  }

  /** "2026-04-15" → "mercredi 15 avril". */
  private formatDay(iso: string): string {
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /**
   * CTA « Réserver ». Cible = page de réservation de la séance (livrée par le ticket 05b :
   * la route /reservation/:id n'existe pas encore, c'est un placeholder assumé).
   * Anonyme → connexion avec returnUrl pour revenir à la réservation après login.
   */
  reserve(item: CatalogueItem): void {
    const target = `/reservation/${item.id}`;
    if (this.auth.isLoggedIn()) {
      this.router.navigateByUrl(target);
    } else {
      this.router.navigate(['/connexion'], { queryParams: { returnUrl: target } });
    }
  }
}
