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
 * Scheda séance del coach (maquette 03_detail_seance_coach, reinterpretata secondo ADR-0005). Il coach vede
 * i partecipanti (dati di sicurezza del cane, note mediche, proprietario per la messaggeria) e, per ogni
 * cane, **valida una competenza** — NON scrive un commento libero : la maquette disegnava una textarea, ma
 * nessuna entità la sostiene e sarebbe una nota RGPD peggiore. La validazione sceglie una `Skill` NON ancora
 * acquisita dal cane → POST /acquired-skill ; le competenze già acquisite restano in sola lettura (chip).
 *
 * Il link «Message» al proprietario apre la messaggeria del coach in composizione (compose=ownerId) : la
 * rotta /coach/messagerie è montata dal 21c ; qui si produce solo il seam (query params letti dal componente
 * messaggeria esistente).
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
  /**
   * Il caricamento del catalogo competenze è FALLITO (≠ catalogo vuoto). Distinzione necessaria : con la
   * sola lista vuota il template concludeva « Toutes les compétences du catalogue sont acquises » — una
   * affermazione **falsa** quando la chiamata non era mai arrivata. Un errore di rete non è un risultato.
   */
  readonly skillsError = signal(false);
  readonly loading = signal(true);
  /** Messaggio d'errore del caricamento (403 non titolare, 404 inesistente) ; null se ok. */
  readonly loadError = signal<string | null>(null);

  /** Competenza scelta nel menu, per cane (dogId → skillId). */
  readonly selected = signal<Record<number, number>>({});
  /** Cane la cui validazione è in corso (bottone/menu disattivati) ; null se nessuna. */
  readonly submittingDog = signal<number | null>(null);
  /** Errore di validazione, per cane (dogId → messaggio). */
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

  /** Catalogo competenze : popola la scelta di validazione. L'errore è ESPOSTO, non inghiottito. */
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

  // ── Validazione competenza ──

  /** Competenze validabili per un cane : catalogo meno le già acquisite dalla view. */
  availableSkills(p: SeanceParticipant): Skill[] {
    const acquired = new Set(p.acquiredSkills.map((s) => s.skillId));
    return this.skills().filter((s) => !acquired.has(s.id));
  }

  onSelect(dogId: number, value: string): void {
    const skillId = Number(value);
    this.selected.update((cur) => ({ ...cur, [dogId]: skillId }));
    // Una nuova scelta azzera l'errore precedente di questa riga.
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
    // La date d'acquisition n'est PAS envoyée : le serveur la fixe au jour de la validation, comme il fixe
    // déjà le coach depuis le token. Auparavant on envoyait la date de la séance — sur une séance à venir
    // elle violait @PastOrPresent côté backend et la validation échouait systématiquement en 400.
    this.skillService.validate(p.dogId, skillId).subscribe({
      next: () => {
        this.submittingDog.set(null);
        this.clearSelection(p.dogId);
        // 201 : ricarico i participants per riflettere la nuova competenza (payload POST a gusci vuoti).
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
      // Già acquisita : ricarico (la competenza passa tra i chip e sparisce dal menu) e segnalo.
      this.clearSelection(dogId);
      this.setRowError(dogId, 'Compétence déjà acquise par ce chien.');
      this.load();
      return;
    }
    if (err.status === 403) {
      // Deux causes sous le même statut : vous n'êtes pas le moniteur titulaire de cette séance, **ou**
      // votre compte coach est INACTIVE (`AcquiredSkillService`). On en désignait une, et le serveur
      // n'en désigne aucune — le 403 est nu (axe §3, côté backend). Le repli nomme donc les deux plutôt
      // que d'en choisir une au hasard ; si un jour le serveur parle, c'est lui qu'on lit.
      this.setRowError(
        dogId,
        apiErrorMessage(err.error) ??
          'Validation refusée : cette séance n’est pas la vôtre, ou votre compte n’est plus actif.',
      );
      return;
    }
    if (err.status === 400) {
      // Requête refusée comme malformée. Le message brut du serveur est une chaîne de bean-validation
      // (« acquisitionDate : … ») : illisible pour un coach, et elle nommait un champ que le formulaire
      // n'expose même pas. On affiche un message d'interface et on laisse la trace technique à la console.
      this.setRowError(dogId, 'La validation a été refusée. Rechargez la page et réessayez.');
      return;
    }
    // Lecture du corps d'erreur : `apiErrorMessage` et pas une relecture manuelle de `err.error.message`.
    // Le ticket 51 a soldé les quatre copies en ligne qui restaient (ici, `admin/seances/liste`,
    // `user/reservation`, `user/messagerie`) — un point de lecture unique n'en est un que s'il est le seul
    // (49/B0).
    this.setRowError(dogId, apiErrorMessage(err.error) ?? 'La validation a échoué. Réessayez.');
  }

  // ── Helpers d'affichage ──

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

  /** Query params pour ouvrir la messagerie du coach en composition vers le propriétaire. */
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
