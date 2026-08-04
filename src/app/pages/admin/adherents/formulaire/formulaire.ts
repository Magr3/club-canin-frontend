import { Component, computed, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../../../core/api-error';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CreateMemberPayload,
  MemberService,
  UpdateMemberPayload,
} from '../../../../core/member.service';

/** Le mot de passe et sa confirmation doivent coïncider (validation croisée au niveau du groupe). */
function passwordMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('passwordConfirm')?.value;
  return password === confirm ? null : { passwordMismatch: true };
}

/**
 * Formulaire adhérent pour l'admin (maquette 03_adherent_formulaire), en création
 * (`/admin/adherents/nouveau`) et en modification anagrafica (`/admin/adherents/:id/modifier`). Consomme
 * le contrat 37d : `POST /member` (201) et `PUT /member/{id}` (200, `MemberUpdateResult`).
 *
 * Reinterpretazione della maquette (VINCOLANTE, 37d) : i due select problematici della maquette sono
 * riletti sull'API reale.
 * - **Ruolo** : `POST /member` crea **solo** un propriétaire. Un coach è un altro endpoint (37e), un
 *   admin non è creabile via API. ⇒ ruolo **fisso Propriétaire**, nessun select.
 * - **Statut** : l'enum reale è `ACTIVE / SUSPENDED / BANNED` (mai «En attente»/«Inactif»). In creazione
 *   il socio nasce `ACTIVE` : nessun select, lo stato è implicito. La **sanzione** (suspension/ban) vive
 *   sulla fiche (azione con conseguenze e conferma-con-conteggio), non in questo form.
 *
 * En modification, l'email est en lecture seule (le serveur la préserve) et le mot de passe n'est pas
 * modifiable ici (self-service du socio, ou reset — hors scope) : les champs de mot de passe disparaissent.
 * Le `memberStatus` est renvoyé **inchangé** (chargé depuis la fiche) — modifier l'anagrafica ne doit
 * jamais sanctionner par inadvertance.
 */
@Component({
  selector: 'app-admin-adherents-formulaire',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulaire.html',
  styleUrl: './formulaire.scss',
})
export class AdminAdherentsFormulaire {
  private readonly fb = inject(FormBuilder);
  private readonly memberService = inject(MemberService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Id de l'adhérent en édition, ou `null` en création. Pilote le titre, le PUT vs POST et les champs. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  /**
   * Formulaire bloqué : l'adhérent ciblé en édition est introuvable (404). On n'affiche alors que le
   * message, pas le formulaire (rien à modifier).
   */
  readonly blocked = signal(false);

  /**
   * `memberStatus` de l'adhérent chargé en édition. Renvoyé inchangé au PUT : une modification anagrafica
   * ne doit pas changer l'état. `null` en création (le serveur force `ACTIVE`).
   */
  private loadedStatus: MemberStatus | null = null;

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      passwordConfirm: ['', Validators.required],
    },
    { validators: passwordMatch },
  );

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam === null) {
      return;
    }

    // ── Mode édition ──
    this.editId.set(Number(idParam));
    // L'email est préservée par le serveur : lecture seule. Le mot de passe ne se change pas ici.
    this.form.controls.email.disable();
    this.form.controls.password.disable();
    this.form.controls.passwordConfirm.disable();

    this.loading.set(true);
    this.memberService.getAdminDetail(this.editId() as number).subscribe({
      next: (member) => {
        this.loadedStatus = member.memberStatus;
        this.form.patchValue({
          firstName: member.firstName,
          lastName: member.lastName,
          email: member.email,
          phoneNumber: member.phoneNumber ?? '',
        });
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 404 ? 'Adhérent introuvable.' : 'Impossible de charger la fiche.',
        );
        this.blocked.set(true);
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    if (this.isEdit()) {
      this.submitUpdate();
    } else {
      this.submitCreate();
    }
  }

  private submitCreate(): void {
    const raw = this.form.getRawValue();
    const payload: CreateMemberPayload = {
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      // Téléphone facultatif : on n'envoie pas une chaîne vide.
      phoneNumber: raw.phoneNumber || undefined,
      password: raw.password,
    };
    this.memberService.createMember(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/adherents'),
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(
          // Le serveur nomme la cause (409 + {message}, ticket 50) : on la lit au lieu de la deviner.
          // Le texte codé en dur disait « par un autre ADHÉRENT », alors que l'unicité porte sur TOUS
          // les AppUser — une collision venant d'un coach envoyait chercher là où elle n'est pas.
          err.status === 409
            ? (apiErrorMessage(err.error) ?? 'Cette adresse email est déjà utilisée par un autre compte.')
            : "La création a échoué. Vérifiez les informations et réessayez.",
        );
      },
    });
  }

  private submitUpdate(): void {
    const raw = this.form.getRawValue();
    const payload: UpdateMemberPayload = {
      id: this.editId() as number,
      firstName: raw.firstName,
      lastName: raw.lastName,
      phoneNumber: raw.phoneNumber || null,
      // Statut renvoyé inchangé : l'édition anagrafica ne sanctionne pas.
      memberStatus: this.loadedStatus as MemberStatus,
    };
    this.memberService.updateMember(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/adherents'),
      error: () => {
        this.submitting.set(false);
        this.error.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
      },
    });
  }
}
