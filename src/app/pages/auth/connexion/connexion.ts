import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { homeForRole } from '../../../core/role.guard';

@Component({
  selector: 'app-connexion',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './connexion.html',
  styleUrl: './connexion.scss',
})
export class Connexion {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
  readonly inscriptionParams = computed(() =>
    this.returnUrl ? { returnUrl: this.returnUrl } : {},
  );

  // Le contrôle `remember` («Se souvenir de moi») a été retiré : il n'était lu nulle part — ni ici, ni
  // dans `AuthService` — et la session ne dépendait pas de lui. Le token va dans `localStorage` dans
  // TOUS les cas, coché ou non : la case cochée ne changeait rien, et la case décochée promettait une
  // session éphémère que l'application ne donnait pas. C'est la promesse la plus discrète du lot, et
  // celle qui porte sur la sécurité.
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      // Redirect differenziato per ruolo (homeForRole: COACH→/coach/dashboard, ADMIN→/admin/dashboard,
      // altrimenti /dashboard), stessa fonte usata dal roleGuard. Un returnUrl esplicito (deep-link)
      // resta prioritario.
      next: (profile) => this.router.navigateByUrl(this.returnUrl ?? homeForRole(profile.role)),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(
          err.status === 401
            ? 'Email ou mot de passe incorrect. Veuillez réessayer.'
            : 'Une erreur est survenue. Veuillez réessayer.',
        );
      },
    });
  }
}
