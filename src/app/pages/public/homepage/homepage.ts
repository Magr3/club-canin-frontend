import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/catalogue.service';
import { CourseTypeService } from '../../../core/course-type.service';
import { ageLabel, courseTypeImage } from '../../../core/course-format';

type QuizStep = 'question' | 'result';

/** Emoji del quiz, nell'ordine della lista (dal cucciolo all'adulto). Solo decorative. */
const QUIZ_ICONS = ['🐶', '🦮', '🐕', '🐕‍🦺'];
const QUIZ_ICON_FALLBACK = '🐾';

@Component({
  selector: 'app-homepage',
  imports: [RouterLink],
  templateUrl: './homepage.html',
  styleUrl: './homepage.scss',
})
export class Homepage implements OnInit {
  private courseTypeService = inject(CourseTypeService);
  private catalogueService = inject(CatalogueService);

  /** Il quiz usa i tipi di corso del backend: si sceglie l'età del cane e si mostra il tipo corrispondente. */
  readonly step = signal<QuizStep>('question');
  readonly selectedTypeId = signal<number | null>(null);

  /** Tipo scelto; null finché non si risponde. */
  readonly result = computed<CourseType | null>(
    () => this.courseTypes().find((ct) => ct.id === this.selectedTypeId()) ?? null,
  );

  courseTypes = signal<CourseType[]>([]);
  courseCount = signal(0);
  error = signal<string | null>(null);

  ngOnInit() {
    this.loadCourseTypes();

    this.catalogueService
      .getCatalogue()
      .subscribe((catalogue) => this.courseCount.set(catalogue.length));
  }

  /** Tipi di corso. Se la chiamata fallisce mostro un errore (non una griglia vuota). */
  loadCourseTypes(): void {
    this.error.set(null);
    this.courseTypeService.getTypes().subscribe({
      next: (list) => this.courseTypes.set(list),
      error: () => this.error.set('Impossible de charger les types de cours pour le moment.'),
    });
  }

  image(ct: CourseType): string {
    return courseTypeImage(ct);
  }

  /** Fascia d'età, con ageLabel (le età sono in mesi). */
  formatAgeRange(ct: CourseType): string {
    return ageLabel(ct.ageMin, ct.ageMax);
  }

  quizIcon(index: number): string {
    return QUIZ_ICONS[index] ?? QUIZ_ICON_FALLBACK;
  }

  selectType(ct: CourseType) {
    this.selectedTypeId.set(ct.id);
    // Piccola pausa per vedere l'opzione scelta prima di passare al risultato.
    setTimeout(() => this.step.set('result'), 350);
  }

  reset() {
    this.selectedTypeId.set(null);
    this.step.set('question');
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
