import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CourseService,
  SeanceParticipant,
  SeanceParticipants,
} from '../../../core/course.service';
import { SkillService } from '../../../core/skill.service';
import { apiErrorMessage } from '../../../core/api-error';
import { formatAge } from '../../../core/dog-age';
import { formatDate } from '../../../core/course-format';

/**
 * Scheda séance del coach: partecipanti (con note mediche e proprietario)
 * e validazione di una competenza per ogni cane.
 */
@Component({
  selector: 'app-coach-seance',
  imports: [RouterLink],
  templateUrl: './seance.html',
  styleUrl: './seance.scss',
})
export class CoachSeance {
  private readonly courseService = inject(CourseService);
  private readonly skillService = inject(SkillService);
  private readonly route = inject(ActivatedRoute);

  private readonly courseId = Number(this.route.snapshot.paramMap.get('id'));

  readonly sheet = signal<SeanceParticipants | null>(null);
  readonly skills = signal<Skill[]>([]);
  /** Il catalogo non si è caricato (diverso da catalogo vuoto). */
  readonly skillsError = signal(false);
  readonly loading = signal(true);
  /** Errore di caricamento (403 non è il suo coach, 404); null se ok. */
  readonly loadError = signal<string | null>(null);

  /** Competenza scelta nel menu, per cane (dogId → skillId). */
  readonly selected = signal<Record<number, number>>({});
  /** Cane con una validazione in corso; null se nessuna. */
  readonly submittingDog = signal<number | null>(null);
  /** Errore per cane (dogId → messaggio). */
  readonly rowError = signal<Record<number, string>>({});

  readonly participants = computed<SeanceParticipant[]>(() => this.sheet()?.participants ?? []);
  readonly occupancy = computed(() => {
    const s = this.sheet();
    return s ? `${s.confirmedCount}/${s.maxParticipants}` : '';
  });
  readonly fillPercent = computed(() => {
    const s = this.sheet();
    if (!s || s.maxParticipants === 0) {
      return 0;
    }
    return Math.min(100, Math.round((s.confirmedCount / s.maxParticipants) * 100));
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.courseService.getParticipants(this.courseId).subscribe({
      next: (data) => {
        this.sheet.set(data);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadError.set(this.loadErrorMessage(err.status));
        this.loading.set(false);
      },
    });
    this.loadSkills();
  }

  /** Catalogo delle competenze. Se fallisce mostro l'errore. */
  loadSkills(): void {
    this.skillsError.set(false);
    this.skillService.getCatalog().subscribe({
      next: (list) => {
        this.skills.set(list);
        this.skillsError.set(false);
      },
      error: () => {
        this.skills.set([]);
        this.skillsError.set(true);
      },
    });
  }

  private loadErrorMessage(status: number): string {
    if (status === 404) {
      return 'Séance introuvable.';
    }
    if (status === 403) {
      return 'Vous n’avez pas accès à cette séance.';
    }
    return 'Impossible de charger la séance. Réessayez.';
  }

  // ── Validazione ──

  /** Competenze ancora da validare: catalogo meno quelle già acquisite. */
  availableSkills(p: SeanceParticipant): Skill[] {
    const acquired = new Set(p.acquiredSkills.map((s) => s.skillId));
    return this.skills().filter((s) => !acquired.has(s.id));
  }

  onSelect(dogId: number, value: string): void {
    const skillId = Number(value);
    this.selected.update((cur) => ({ ...cur, [dogId]: skillId }));
    // Una nuova scelta cancella l'errore precedente.
    this.clearRowError(dogId);
  }

  canValidate(dogId: number): boolean {
    return !!this.selected()[dogId] && this.submittingDog() === null;
  }

  validate(p: SeanceParticipant): void {
    const skillId = this.selected()[p.dogId];
    if (!skillId || this.submittingDog() !== null) {
      return;
    }
    this.submittingDog.set(p.dogId);
    this.clearRowError(p.dogId);
    // Non mando la data: la mette il server (con la data della séance futura il backend dava 400).
    this.skillService.validate(p.dogId, skillId).subscribe({
      next: () => {
        this.submittingDog.set(null);
        this.clearSelection(p.dogId);
        // 201: ricarico i partecipanti per vedere la nuova competenza.
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.submittingDog.set(null);
        this.handleValidateError(p.dogId, err);
      },
    });
  }

  private handleValidateError(dogId: number, err: HttpErrorResponse): void {
    if (err.status === 409) {
      // Già acquisita: ricarico e mostro un messaggio.
      this.clearSelection(dogId);
      this.setRowError(dogId, 'Compétence déjà acquise par ce chien.');
      this.load();
      return;
    }
    if (err.status === 403) {
      // 403: o non è il coach della séance o il suo account è INACTIVE. Il server non dice quale,
      // quindi il messaggio di default le cita tutte e due.
      this.setRowError(
        dogId,
        apiErrorMessage(err.error) ??
          'Validation refusée : cette séance n’est pas la vôtre, ou votre compte n’est plus actif.',
      );
      return;
    }
    if (err.status === 400) {
      // 400: il messaggio del server è tecnico, ne mostro uno più chiaro e lascio il dettaglio in console.
      this.setRowError(dogId, 'La validation a été refusée. Rechargez la page et réessayez.');
      return;
    }
    this.setRowError(dogId, apiErrorMessage(err.error) ?? 'La validation a échoué. Réessayez.');
  }

  // ── Helper ──

  headerDate(): string {
    const s = this.sheet();
    return s ? formatDate(s.date) : '';
  }

  ageLabel(p: SeanceParticipant): string {
    return formatAge(p.ageInMonths);
  }

  sexLabel(p: SeanceParticipant): string {
    return p.sex === 'MALE' ? 'Mâle' : 'Femelle';
  }

  ownerName(p: SeanceParticipant): string {
    return `${p.owner.firstName} ${p.owner.lastName}`;
  }

  /** Query params per aprire la messaggistica verso il proprietario. */
  messageQuery(p: SeanceParticipant): Record<string, string> {
    return { compose: String(p.owner.id), name: this.ownerName(p) };
  }

  rowErrorOf(dogId: number): string | null {
    return this.rowError()[dogId] ?? null;
  }

  private setRowError(dogId: number, message: string): void {
    this.rowError.update((cur) => ({ ...cur, [dogId]: message }));
  }

  private clearRowError(dogId: number): void {
    this.rowError.update((cur) => {
      if (!(dogId in cur)) {
        return cur;
      }
      const next = { ...cur };
      delete next[dogId];
      return next;
    });
  }

  private clearSelection(dogId: number): void {
    this.selected.update((cur) => {
      const next = { ...cur };
      delete next[dogId];
      return next;
    });
  }
}
