import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MemberProfile, MemberService } from '../../../core/member.service';
import { AuthService } from '../../../core/auth.service';

/**
 * Pagina profilo del membre (M1) : lettura dei propri dati e modifica di quelli consentiti
 * (firstName/lastName/phoneNumber/photo). L'email è in sola lettura (il BE la ignora comunque).
 *
 * Stato SUSPENDED : bandeau esplicativo in cima + form in sola lettura. Le letture restano attive.
 * Il disabled è cortesia UX — la garanzia resta lato server (12a risponde 403). Cfr. «Principio FE/BE».
 */
@Component({
  selector: 'app-profil',
  imports: [ReactiveFormsModule],
  templateUrl: './profil.html',
  styleUrl: './profil.scss',
})
export class Profil {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly memberService = inject(MemberService);

  readonly profile = signal<MemberProfile | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly submitting = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly saved = signal(false);

  readonly suspended = computed(() => this.profile()?.memberStatus === 'SUSPENDED');

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    phoneNumber: ['', [Validators.maxLength(20)]],
    photo: ['', [Validators.maxLength(100)]],
  });

  constructor() {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.memberService.getMe().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form.reset({
          firstName: profile.firstName,
          lastName: profile.lastName,
          phoneNumber: profile.phoneNumber ?? '',
          photo: profile.photo ?? '',
        });
        // Un compte suspendu peut lire mais pas écrire : form en lecture seule (cortesia UX).
        if (profile.memberStatus === 'SUSPENDED') {
          this.form.disable();
        } else {
          this.form.enable();
        }
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    // Garde-fou : un suspendu ne soumet pas (le form est déjà disabled, mais la garantie reste ici).
    if (this.suspended()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.saveError.set(null);
    this.saved.set(false);

    const raw = this.form.getRawValue();
    this.memberService
      .updateMe({
        firstName: raw.firstName,
        lastName: raw.lastName,
        phoneNumber: raw.phoneNumber || undefined,
        photo: raw.photo || undefined,
      })
      .subscribe({
        next: () => {
          // Le PUT renvoie 204 sans corps : on ré-exécute GET /member/me pour rafraîchir l'affichage.
          this.submitting.set(false);
          this.saved.set(true);
          this.loadProfile();
          // Le PUT ne renvoie rien : la page se recharge (ci-dessus) — mais la sidebar lit le profil
          // mis en cache par AuthService (49/A10), qui n'était PAS invalidé : le nom d'avant survivait
          // sur tout écran authentifié jusqu'au prochain rechargement complet. On re-lit la source
          // (le serveur) plutôt que de recopier à la main les champs dans le cache : deux copies
          // synchronisées à la main sont une divergence en attente (ticket 10). Un PUT en échec ne
          // touche à rien (ticket 50).
          this.auth.loadProfile().subscribe({ error: () => undefined });
        },
        error: () => {
          this.submitting.set(false);
          this.saveError.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
        },
      });
  }

  /** Initiales pour l'avatar (ex. « Marie Curie » → « MC »). */
  initials(): string {
    const p = this.profile();
    if (!p) {
      return '';
    }
    return `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
  }

  /** Date d'inscription lisible : "2026-07-28" → "28 juillet 2026" (charte : dates en français). */
  memberSince(): string {
    const iso = this.profile()?.registrationDate;
    if (!iso) {
      return '';
    }
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}
