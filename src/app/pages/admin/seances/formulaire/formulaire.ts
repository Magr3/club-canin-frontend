import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import {
  AdminCourseItem,
  AdminCourseTypeItem,
  CoachOption,
  CoursePayload,
  CourseService,
} from '../../../../core/course.service';
import { ageLabel } from '../../../../core/course-format';

/**
 * Statut proposto in pianificazione : sottoinsieme di `CourseStatus` **senza** `CANCELLED`. Annullare una
 * séance con iscritti innesca la cascata del 30 e richiede la conferma-con-conteggio del 37h : la
 * transizione a `CANCELLED` è deferita a quel ticket (pianificazione ≠ annullamento con conseguenze).
 */
type PlanningStatus = Extract<CourseStatus, 'OPEN' | 'COMPLETED'>;

/** L'heure de fin doit être postérieure à l'heure de début (validation croisée au niveau du groupe). */
function timeOrder(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startTime')?.value;
  const end = group.get('endTime')?.value;
  if (!start || !end) {
    return null;
  }
  return end > start ? null : { timeOrder: true };
}

/**
 * Formulaire de planification d'une séance (maquette 05_seance_formulaire), en création
 * (`/admin/seances/nouvelle`) et en modification (`/admin/seances/:id/modifier`). Consomme le contrat 37g :
 * `POST /course` (201) et `PUT /course/{id}` (200), avec le référentiel `GET /course-type/list` et
 * `GET /coach/list`.
 *
 * Reinterpretazione della maquette (37g) : **niente «min participants»** (solo `maxParticipants`, D7) ;
 * le type de cours pilota una **age-preview in sola lettura** (il vincolo d'età vive nel `CourseType`) ; il
 * select coach mostra i soli `ACTIVE` (un `INACTIVE` assegnato lato server → 422) ; il select statut offre
 * **solo** `OPEN`/`COMPLETED` (l'`Annulé` è deferito a 37h). In modifica il `courseType` è **immutabile**
 * (il server lo preserva → il select è disabilitato).
 *
 * Assenza di `GET /course/{id}` singolo nel contratto : per pre-riempire il form in modifica si riusa
 * `GET /course/list` e si cerca l'id (robusto anche su navigazione diretta all'URL).
 */
@Component({
  selector: 'app-admin-seances-formulaire',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulaire.html',
  styleUrl: './formulaire.scss',
})
export class AdminSeancesFormulaire {
  private readonly fb = inject(FormBuilder);
  private readonly courseService = inject(CourseService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly types = signal<AdminCourseTypeItem[]>([]);
  readonly coaches = signal<CoachOption[]>([]);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  /** Id de la séance en édition, ou `null` en création. Pilote le titre, le PUT vs POST et le verrou du type. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  /**
   * Formulaire bloqué : la séance ciblée existe mais ne peut pas être planifiée ici (annulée). On n'affiche
   * alors que le message, pas le formulaire — rééditer une séance `CANCELLED` reviendrait à la ré-ouvrir
   * (`OPEN`), la transition inverse de l'annulation, hors de ce ticket (l'annulation est du ressort du 37h).
   */
  readonly blocked = signal(false);

  /** Coach assegnabili : i soli `ACTIVE` (un `INACTIVE` non è proposto — ticket 16). */
  readonly activeCoaches = computed(() => this.coaches().filter((c) => c.status === 'ACTIVE'));

  readonly form = this.fb.nonNullable.group(
    {
      courseTypeId: [null as number | null, Validators.required],
      maxParticipants: [8, [Validators.required, Validators.min(1)]],
      date: ['', Validators.required],
      startTime: ['', Validators.required],
      endTime: ['', Validators.required],
      courseStatus: ['OPEN' as PlanningStatus, Validators.required],
      coachId: [null as number | null, Validators.required],
    },
    { validators: timeOrder },
  );

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    const editing = idParam !== null;
    if (editing) {
      this.editId.set(Number(idParam));
    }

    forkJoin({
      types: this.courseService.getTypes(),
      coaches: this.courseService.getCoaches(),
      // Nessun GET /course/{id} singolo : in modifica si pesca dalla lista admin.
      course: editing ? this.courseService.getAdminList() : of(null),
    }).subscribe({
      next: ({ types, coaches, course }) => {
        this.types.set(types);
        this.coaches.set(coaches);
        if (editing) {
          const found = course?.find((c) => c.id === this.editId());
          if (!found) {
            this.error.set('Séance introuvable.');
            this.blocked.set(true);
          } else if (found.courseStatus === 'CANCELLED') {
            // Annuler/ré-ouvrir est du ressort du 37h : on refuse de rééditer une séance annulée.
            this.error.set("Une séance annulée ne peut pas être modifiée ici.");
            this.blocked.set(true);
          } else {
            this.patchFrom(found);
            // `courseType` immutabile in modifica : verrouillé (le serveur le préserve de toute façon).
            this.form.controls.courseTypeId.disable();
          }
        }
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger le formulaire.');
        this.loading.set(false);
      },
    });
  }

  /** Pré-remplit le formulaire depuis la séance à modifier (horaires ramenés à HH:mm pour l'input time). */
  private patchFrom(c: AdminCourseItem): void {
    this.form.patchValue({
      courseTypeId: c.courseType.id,
      maxParticipants: c.maxParticipants,
      date: c.date,
      startTime: c.startTime.slice(0, 5),
      endTime: c.endTime.slice(0, 5),
      // Une séance CANCELLED ne se modifie pas ici (→ 37h) : par sûreté on retombe sur OPEN.
      courseStatus: c.courseStatus === 'COMPLETED' ? 'COMPLETED' : 'OPEN',
      coachId: c.coach.id,
    });
  }

  /** Tranche d'âge du type sélectionné, en lecture seule : «6 – 12 mois» ou «6 mois et plus» (ageMax null). */
  agePreviewLabel(): string {
    const id = this.form.controls.courseTypeId.value;
    const type = this.types().find((t) => t.id === id);
    return type ? ageLabel(type.ageMin, type.ageMax) : '';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const payload: CoursePayload = {
      courseType: { id: raw.courseTypeId as number },
      coach: { id: raw.coachId as number },
      date: raw.date,
      startTime: raw.startTime,
      endTime: raw.endTime,
      maxParticipants: raw.maxParticipants,
      courseStatus: raw.courseStatus,
    };

    this.submitting.set(true);
    this.error.set(null);

    const request = this.isEdit()
      ? this.courseService.updateCourse(this.editId() as number, payload)
      : this.courseService.createCourse(payload);

    // Le corps d'erreur du backend est un ApiError {message} ; null si absent ou mal formé.
    request.subscribe({
      next: () => this.router.navigateByUrl('/admin/seances'),
      error: (err: { status?: number; error?: unknown }) => {
        this.submitting.set(false);
        this.error.set(
          err.status === 422
            ? // Il y a désormais PLUSIEURS règles en 422 sur PUT /course : coach désactivé (16) et
              // capacité réduite sous les inscriptions confirmées. Chacune renvoie son propre
              // {message} ; l'afficher tel quel évite de nommer la mauvaise cause — le texte était
              // figé sur le coach et aurait menti sur le refus de capacité.
              (this.serverMessage(err.error) ??
              'Ce coach est désactivé et ne peut pas être assigné à une séance.')
            : "L'enregistrement a échoué. Vérifiez les informations et réessayez.",
        );
      },
    });
  }

  /** Le `message` d'un corps d'erreur ApiError, ou null s'il est absent. */
  private serverMessage(body: unknown): string | null {
    if (body && typeof body === 'object') {
      const message = (body as { message?: unknown }).message;
      if (typeof message === 'string' && message.length > 0) {
        return message;
      }
    }
    return null;
  }
}
