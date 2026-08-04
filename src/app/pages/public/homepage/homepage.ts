import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/catalogue.service';
import { CourseTypeService } from '../../../core/course-type.service';
import { ageLabel, courseTypeImage } from '../../../core/course-format';

type QuizStep = 'question' | 'result';

/**
 * Émojis du questionnaire, indexés sur l'ORDRE du référentiel (qui va du chiot à l'adulte). Purement
 * décoratif : aucune affirmation ne repose dessus, et un type ajouté au-delà retombe sur la patte.
 */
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

  /**
   * **Le questionnaire lit le référentiel, il ne le récite pas** (ticket 51). Il portait une table de 12
   * parcours (4 âges × 3 objectifs) écrite dans ce fichier, qui recommandait **7 titres** dont **un seul**
   * existait au club : « Sociabilisation », « Éducation canine », « Sport canin — Agility »… n'ont jamais
   * été des `CourseType`. Onze parcours sur douze menaient à un cours inventé, et « Voir les détails »
   * ouvrait ensuite /nos-cours, qui liste les types RÉELS — la page d'arrivée démentait la recommandation.
   *
   * La seconde question (« votre objectif : sociabiliser / éduquer / faire du sport ») est tombée avec la
   * table : le modèle ne connaît pas cette dimension, aucune réponse n'y était mappable, et le résultat
   * était de toute façon choisi sans elle.
   *
   * Ce qui reste est l'**âge**, qui n'est pas une approximation : c'est la règle que
   * `BookingPolicy.isAgeEligible` applique pour accepter ou refuser une réservation
   * (`ageMin <= âge <= ageMax`, `ageMax` nul = pas de borne haute). Le questionnaire cesse d'être décoratif
   * et devient l'exposition d'une règle de domaine — et il suit le référentiel tout seul le jour où
   * l'admin modifie un type. La table écrite à la main, elle, aurait commencé à mentir à la première
   * modification, sans que personne le voie.
   */
  readonly step = signal<QuizStep>('question');
  readonly selectedTypeId = signal<number | null>(null);

  /** Le type choisi, relu dans le référentiel courant : null tant qu'on n'a pas répondu. */
  readonly result = computed<CourseType | null>(
    () => this.courseTypes().find((ct) => ct.id === this.selectedTypeId()) ?? null,
  );

  // Dati dal backend
  courseTypes = signal<CourseType[]>([]);
  courseCount = signal(0);
  error = signal<string | null>(null);

  ngOnInit() {
    this.loadCourseTypes();

    this.catalogueService
      .getCatalogue()
      .subscribe((catalogue) => this.courseCount.set(catalogue.length));
  }

  /**
   * Le référentiel des types de cours, première section de la page. L'erreur était **avalée** (aucun
   * callback `error`) : un backend en panne rendait une grille vide, que rien ne distinguait d'un club
   * qui ne proposerait aucun cours. Même famille que A1bis — un échec silencieux qui se lit comme un
   * fait.
   */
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

  /**
   * Tranche d'âge d'un type de cours. Délègue à `ageLabel`, la seule source de cette formatation dans
   * l'application (déjà utilisée par la liste des séances et le formulaire de planification côté admin).
   *
   * Cette méthode calculait auparavant son propre libellé et se trompait deux fois : les bornes du modèle
   * sont en **mois** (`age_min`/`age_max`, cf. CourseType) et étaient affichées en **« ans »** — « École du
   * chiot », 0 à 5 mois, s'annonçait « Moins de 5 ans » ; et `ageMax` étant **nullable** côté backend
   * (« Adulte » n'a pas de borne haute), le test `ct.ageMax >= 100` était faux pour `null` et la carte
   * finissait sur « 24 — null ans ». Sur la première section de la page d'accueil.
   */
  formatAgeRange(ct: CourseType): string {
    return ageLabel(ct.ageMin, ct.ageMax);
  }

  /** Émoji décoratif d'une option, par sa place dans le référentiel. Aucune donnée n'en dépend. */
  quizIcon(index: number): string {
    return QUIZ_ICONS[index] ?? QUIZ_ICON_FALLBACK;
  }

  selectType(ct: CourseType) {
    this.selectedTypeId.set(ct.id);
    // Le délai laisse voir l'option sélectionnée avant que le panneau ne bascule (comportement d'origine).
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
