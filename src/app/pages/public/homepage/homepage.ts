import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/catalogue.service';
import { CourseTypeService } from '../../../core/course-type.service';
import { ageLabel, courseTypeImage } from '../../../core/course-format';

type QuizAge = 'chiot' | 'jeune' | 'ado' | 'adulte';
type QuizObjective = 'social' | 'educ' | 'sport';
type QuizStep = 1 | 2 | 'result';

type QuizTag = { text: string; bg: string; color: string };
type QuizRecommendation = { title: string; desc: string; tags: QuizTag[] };

const RECOMMENDATIONS: Record<string, QuizRecommendation> = {
  'chiot-social': {
    title: 'École du chiot',
    desc: "Parfait pour les premiers pas ! Votre chiot découvrira le monde en douceur avec d'autres chiots de son âge.",
    tags: [
      { text: 'Moins de 5 mois', bg: '#E1F5EE', color: '#5A8F4E' },
      { text: 'Sociabilisation', bg: '#FAECE7', color: '#993C1D' },
    ],
  },
  'chiot-educ': {
    title: 'École du chiot',
    desc: "Les fondations de l'éducation commencent ici. Assis, couché, rappel — tout commence par le jeu.",
    tags: [
      { text: 'Moins de 5 mois', bg: '#E1F5EE', color: '#5A8F4E' },
      { text: 'Bases éducation', bg: '#FAEEDA', color: '#9A6B0F' },
    ],
  },
  'chiot-sport': {
    title: 'École du chiot',
    desc: "Votre chiot est plein d'énergie ! On commence par les bases avant de passer aux parcours — patience !",
    tags: [
      { text: 'Moins de 5 mois', bg: '#E1F5EE', color: '#5A8F4E' },
      { text: 'Éveil moteur', bg: '#EEEDFE', color: '#534AB7' },
    ],
  },
  'jeune-social': {
    title: 'Sociabilisation',
    desc: 'Rencontres contrôlées entre chiens pour développer les codes sociaux. Idéal à cet âge !',
    tags: [
      { text: '5-12 mois', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Sociabilisation', bg: '#FAECE7', color: '#993C1D' },
    ],
  },
  'jeune-educ': {
    title: 'Éducation canine',
    desc: 'Rappel, marche en laisse, obéissance — les fondamentaux pour un chien bien dans ses pattes.',
    tags: [
      { text: '5-12 mois', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Éducation', bg: '#FAEEDA', color: '#9A6B0F' },
    ],
  },
  'jeune-sport': {
    title: 'Éducation + Agility découverte',
    desc: "On pose les bases éducatives puis on introduit les premiers parcours d'agility !",
    tags: [
      { text: '5-12 mois', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Sport', bg: '#EEEDFE', color: '#534AB7' },
    ],
  },
  'ado-social': {
    title: 'Sociabilisation',
    desc: "Rencontres entre chiens pour renforcer les codes sociaux à l'âge le plus critique.",
    tags: [
      { text: '1-2 ans', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Sociabilisation', bg: '#FAECE7', color: '#993C1D' },
    ],
  },
  'ado-educ': {
    title: 'Éducation canine',
    desc: "Perfectionnement de l'obéissance, gestion des distractions, travail en environnement réel.",
    tags: [
      { text: '1-2 ans', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Éducation', bg: '#FAEEDA', color: '#9A6B0F' },
    ],
  },
  'ado-sport': {
    title: 'Sport canin — Agility',
    desc: "Votre chien est prêt pour l'agility ! Parcours, sauts et tunnels pour se dépenser.",
    tags: [
      { text: '1-2 ans', bg: '#FAEEDA', color: '#9A6B0F' },
      { text: 'Agility', bg: '#EEEDFE', color: '#534AB7' },
    ],
  },
  'adulte-social': {
    title: 'Sociabilisation',
    desc: 'Groupes de promenade encadrée et rencontres pour maintenir une bonne socialisation.',
    tags: [
      { text: '2+ ans', bg: '#E6F1FB', color: '#378ADD' },
      { text: 'Sociabilisation', bg: '#FAECE7', color: '#993C1D' },
    ],
  },
  'adulte-educ': {
    title: 'Éducation confirmé',
    desc: 'Obéissance avancée, travail à distance, situations complexes. Pour les chiens avec des bases.',
    tags: [
      { text: '2+ ans', bg: '#E6F1FB', color: '#378ADD' },
      { text: 'Éducation', bg: '#FAEEDA', color: '#9A6B0F' },
    ],
  },
  'adulte-sport': {
    title: 'Sport canin — Agility / Parcours',
    desc: 'Agility compétition, canicross, parcours sportifs. Le sport à fond avec votre compagnon !',
    tags: [
      { text: '2+ ans', bg: '#E6F1FB', color: '#378ADD' },
      { text: 'Sport', bg: '#EEEDFE', color: '#534AB7' },
    ],
  },
};

@Component({
  selector: 'app-homepage',
  imports: [RouterLink],
  templateUrl: './homepage.html',
  styleUrl: './homepage.scss',
})
export class Homepage implements OnInit {
  private courseTypeService = inject(CourseTypeService);
  private catalogueService = inject(CatalogueService);

  readonly ageOptions = [
    { value: 'chiot', icon: '🐶', label: 'Moins de 5 mois' },
    { value: 'jeune', icon: '🦮', label: '5 — 12 mois' },
    { value: 'ado', icon: '🐕', label: '1 — 2 ans' },
    { value: 'adulte', icon: '🐕‍🦺', label: 'Plus de 2 ans' },
  ] as const;

  readonly objectiveOptions = [
    { value: 'social', icon: '🤝', label: 'Sociabiliser' },
    { value: 'educ', icon: '🎓', label: 'Éduquer / obéissance' },
    { value: 'sport', icon: '⚡', label: 'Faire du sport' },
  ] as const;

  // Quiz state
  step = signal<QuizStep>(1);
  selectedAge = signal<QuizAge | ''>('');
  selectedObjective = signal<QuizObjective | ''>('');

  result = computed<QuizRecommendation>(() => {
    const age = this.selectedAge();
    const obj = this.selectedObjective();
    if (!age || !obj) return RECOMMENDATIONS['adulte-educ'];
    return RECOMMENDATIONS[`${age}-${obj}`] ?? RECOMMENDATIONS['adulte-educ'];
  });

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

  selectAge(age: QuizAge) {
    this.selectedAge.set(age);
    setTimeout(() => this.step.set(2), 350);
  }

  selectObjective(obj: QuizObjective) {
    this.selectedObjective.set(obj);
    setTimeout(() => this.step.set('result'), 350);
  }

  goBack() {
    this.step.set(1);
  }

  reset() {
    this.selectedAge.set('');
    this.selectedObjective.set('');
    this.step.set(1);
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
