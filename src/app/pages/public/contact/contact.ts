import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

type Subject = { value: string; label: string };

const SUBJECTS: Subject[] = [
  { value: 'renseignements', label: 'Renseignements sur les cours' },
  { value: 'inscription', label: 'Inscription' },
  { value: 'annulation', label: 'Annulation / modification' },
  { value: 'partenariat', label: 'Partenariat' },
  { value: 'autre', label: 'Autre' },
];

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
})
export class Contact {
  private fb = inject(FormBuilder);

  readonly subjects = SUBJECTS;
  readonly success = signal(false);

  readonly form = this.fb.nonNullable.group({
    prenom: ['', Validators.required],
    nom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    sujet: ['', Validators.required],
    message: ['', Validators.required],
    rgpd: [false, Validators.requiredTrue],
  });

  hasError(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && control.touched;
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    // TODO: inviare al backend
    this.success.set(true);
    this.form.reset();

    setTimeout(() => {
      document
        .querySelector('.success-banner')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 0);
  }
}
