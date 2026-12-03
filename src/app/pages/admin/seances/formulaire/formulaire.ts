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
import { apiErrorMessage } from '../../../../core/api-error';

/** Stati scelti nel form: niente CANCELLED, l'annullamento si fa dalla lista (con conferma). */
type PlanningStatus = Extract<CourseStatus, 'OPEN' | 'COMPLETED'>;

/** L'ora di fine deve essere dopo l'ora di inizio. */
function timeOrder(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startTime')?.value;
  const end = group.get('endTime')?.value;
  if (!start || !end) {
    return null;
  }
  return end > start ? null : { timeOrder: true };
}

/**
 * Form séance per l'admin: creazione (/admin/seances/nouvelle) e modifica (/admin/seances/:id/modifier).
 * POST /course (201) o PUT /course/{id} (200).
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

  /** Id della séance in modifica, null in creazione. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  /** Una séance annullata non si modifica da qui: mostro solo il messaggio. */
  readonly blocked = signal(false);

  /** Solo i coach ACTIVE. */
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
      // Non c'è un GET /course/{id}: in modifica la prendo dalla lista admin.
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
            this.error.set("Une séance annulée ne peut pas être modifiée ici.");
            this.blocked.set(true);
          } else {
            this.patchFrom(found);
            // In modifica il tipo di corso non si cambia (il server lo ignora comunque).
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

  /** Riempie il form con la séance (orari in HH:mm per l'input time). */
  private patchFrom(c: AdminCourseItem): void {
    this.form.patchValue({
      courseTypeId: c.courseType.id,
      maxParticipants: c.maxParticipants,
      date: c.date,
      startTime: c.startTime.slice(0, 5),
      endTime: c.endTime.slice(0, 5),
      // Per sicurezza CANCELLED diventa OPEN (ma qui non si arriva, vedi blocked).
      courseStatus: c.courseStatus === 'COMPLETED' ? 'COMPLETED' : 'OPEN',
      coachId: c.coach.id,
    });
  }

  /** Fascia d'età del tipo scelto: "6 – 12 mois" o "6 mois et plus". */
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

    request.subscribe({
      next: () => this.router.navigateByUrl('/admin/seances'),
      error: (err: { status?: number; error?: unknown }) => {
        this.submitting.set(false);
        this.error.set(
          err.status === 422
            ? // Il 422 può avere più cause (coach inattivo, posti sotto il numero di iscritti):
              // mostro il messaggio del server.
              (apiErrorMessage(err.error) ??
              'Ce coach est désactivé et ne peut pas être assigné à une séance.')
            : "L'enregistrement a échoué. Vérifiez les informations et réessayez.",
        );
      },
    });
  }
}
