import { Component, computed, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../../core/api-error';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/** I due mot de passe devono coincidere. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('passwordConfirm')?.value;
  return confirm && password !== confirm ? { passwordMismatch: true } : null;
}

type Strength = { pct: number; color: string; label: string };

@Component({
  selector: 'app-inscription',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './inscription.html',
  styleUrl: './inscription.scss',
})
export class Inscription {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly showConfirm = signal(false);

  readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
  readonly connexionParams = computed(() =>
    this.returnUrl ? { returnUrl: this.returnUrl } : {},
  );

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: ['', [Validators.maxLength(20), Validators.pattern(/^[\d\s+\-().]{6,20}$/)]],
      password: [
        '',
        [Validators.required, Validators.pattern(/^(?=.*[A-Z])(?=.*\d).{8,}$/)],
      ],
      passwordConfirm: ['', [Validators.required]],
      // Une case `requiredTrue` « J'accepte les conditions d'utilisation et la politique de
      // confidentialité » bloquait l'inscription tant qu'on n'acceptait pas **deux documents qui
      // n'existent pas** : les deux liens étaient des `href="#"` avec `preventDefault()`. Exiger un
      // consentement à un texte introuvable n'est pas une garantie juridique, c'est une case à cocher
      // sans objet — et c'était le plus grave des sept liens morts, parce qu'il barrait le parcours
      // d'inscription. Retirée : quand les documents existeront, la case reviendra avec eux.
    },
    { validators: passwordsMatch },
  );

  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, {
    initialValue: '',
  });

  readonly strength = computed<Strength | null>(() => {
    const value = this.passwordValue();
    if (!value) {
      return null;
    }
    let score = 0;
    if (value.length >= 8) score++;
    if (value.length >= 12) score++;
    if (/[A-Z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;

    if (score <= 2) return { pct: 33, color: '#E24B4A', label: 'Faible' };
    if (score <= 3) return { pct: 66, color: '#D4941A', label: 'Moyen' };
    return { pct: 100, color: '#7BAE6E', label: 'Fort' };
  });

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  toggleConfirm(): void {
    this.showConfirm.update((v) => !v);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const value = this.form.getRawValue();
    this.auth
      .register({
        firstName: value.firstName,
        lastName: value.lastName,
        email: value.email,
        password: value.password,
        phoneNumber: value.phoneNumber || undefined,
      })
      .subscribe({
        next: () =>
          this.router.navigate(['/connexion'], { queryParams: this.connexionParams() }),
        error: (err) => {
          this.submitting.set(false);
          this.error.set(
            // Le serveur nomme la cause (409 + {message}, ticket 50) ; repli local s'il se tait.
            err.status === 409
              ? (apiErrorMessage(err.error) ?? 'Cette adresse email est déjà utilisée par un autre compte.')
              : 'Une erreur est survenue. Veuillez réessayer.',
          );
        },
      });
  }
}
