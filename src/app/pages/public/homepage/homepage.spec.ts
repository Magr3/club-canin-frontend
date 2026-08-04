import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Homepage } from './homepage';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Les quatre types du jeu d'essai, bornes EN MOIS, « Adulte » sans borne haute (ageMax null). */
const courseTypes: CourseType[] = [
  { id: 1, name: 'École du chiot', description: '', ageMin: 0, ageMax: 5, requiredSkills: [] },
  { id: 2, name: 'Éducation de base', description: '', ageMin: 6, ageMax: 12, requiredSkills: [] },
  { id: 3, name: 'Éducation intermédiaire', description: '', ageMin: 12, ageMax: 24, requiredSkills: [] },
  { id: 4, name: 'Adulte', description: '', ageMin: 24, ageMax: null, requiredSkills: [] },
];

describe('Homepage', () => {
  let fixture: ComponentFixture<Homepage>;
  let component: Homepage;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Homepage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Homepage);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Répond aux deux appels de l'initialisation : types de cours puis catalogue (compteur de séances). */
  function loadOk(types: CourseType[] = courseTypes): void {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course-type/list`).flush(types);
    httpMock.expectOne(`${api}/course/catalogue`).flush([]);
    fixture.detectChanges();
  }

  /**
   * Le défaut, sur la première section de la page d'accueil, au-dessus de la ligne de flottaison : les
   * bornes du modèle sont en MOIS et étaient rendues en « ans » (« École du chiot », 0 à 5 mois, devenait
   * « Moins de 5 ans »), et `ageMax` étant nullable côté backend, la carte « Adulte » finissait sur
   * « 24 — null ans ». La formatation correcte existait déjà : `ageLabel` de core/course-format.
   */
  it('rend les tranches d’âge en MOIS, jamais en « ans »', () => {
    loadOk();

    const ages = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.age'),
    ).map((el) => el.textContent?.trim());

    expect(ages).toEqual(['0 – 5 mois', '6 – 12 mois', '12 – 24 mois', '24 mois et plus']);
  });

  it('ne rend jamais la chaîne « null » ni le mot « ans » dans les tranches d’âge', () => {
    loadOk();

    const text = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.age'))
      .map((el) => el.textContent ?? '')
      .join(' ');

    expect(text).not.toContain('null');
    expect(text).not.toContain('ans');
  });

  it('un type sans borne haute s’annonce « et plus », pas avec une borne inventée', () => {
    loadOk([courseTypes[3]]);

    expect(component.formatAgeRange(courseTypes[3])).toBe('24 mois et plus');
  });

  /**
   * La page d'accueil affichait, à côté du seul chiffre vrai (« Cours programmés », compté sur le
   * catalogue), trois affirmations que rien ne soutient : « 8 moniteurs diplômés » — invérifiable, et
   * pas affichable juste puisque `GET /coach/list` demande une authentification —, « Fondé en 2018 »
   * (deux fois : le bloc « Année de création » et le paragraphe) et des « tarifs associatifs » dans une
   * application où rien n'a de prix. La proximité d'un KPI réel leur prêtait sa crédibilité.
   */
  it('n’affiche aucun chiffre que le système ne connaît pas (moniteurs, année, tarif)', () => {
    loadOk();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('8 moniteurs');
    expect(text).not.toContain('2018');
    expect(text).not.toContain('Année de création');
    expect(text).not.toContain('Tarifs');
    expect(text).not.toContain("cours d'essai");
    // Le KPI qui reste est compté sur le catalogue, pas écrit à la main.
    expect(text).toContain('Cours programmés');
  });

  /** Deux avis signés de personnes qui n'existent pas : l'application n'a aucune notion d'avis. */
  it('ne rend aucun témoignage : il n’y en a pas dans le modèle', () => {
    loadOk();

    const html = fixture.nativeElement as HTMLElement;
    const text = html.textContent ?? '';
    expect(html.querySelectorAll('.testi-quote').length).toBe(0);
    expect(text).not.toContain('Sophie L.');
    expect(text).not.toContain('Marc D.');
  });

  /**
   * L'appel au référentiel n'avait aucun callback d'erreur : un backend en panne rendait une grille vide,
   * que rien ne distinguait d'un club sans aucun cours. Même famille que A1bis.
   */
  it('une erreur sur le référentiel est dite, pas avalée, et se rejoue', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(`${api}/course-type/list`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    httpMock.expectOne(`${api}/course/catalogue`).flush([]);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Impossible de charger les types de cours');
    expect(html.querySelectorAll('.t-card').length).toBe(0);

    (html.querySelector('.types-state button') as HTMLButtonElement).click();
    httpMock.expectOne(`${api}/course-type/list`).flush(courseTypes);
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(html.querySelectorAll('.t-card').length).toBe(4);
  });

  it('un référentiel vide le dit, au lieu de rendre une grille muette', () => {
    loadOk([]);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "Aucun type de cours n'est publié",
    );
  });

  /**
   * **Le défaut du ticket 51.** Le questionnaire portait une table de 12 parcours écrite dans le
   * composant, qui recommandait 7 titres dont **un seul** existait au club — « Sociabilisation »,
   * « Éducation canine », « Sport canin — Agility »… n'ont jamais été des `CourseType`. Onze parcours sur
   * douze menaient à un cours inventé, et « Voir les détails » ouvrait /nos-cours, qui liste les types
   * réels : la page d'arrivée démentait la recommandation. C'est la section la plus interactive de la
   * vitrine, et la seule qui promettait un cours nommément.
   *
   * La seconde question (l'objectif) est tombée avec la table : le modèle n'a pas cette dimension.
   */
  describe('questionnaire', () => {
    const withDescriptions: CourseType[] = [
      {
        id: 1,
        name: 'École du chiot',
        description: 'Socialisation et premières bases',
        ageMin: 0,
        ageMax: 5,
        requiredSkills: [],
      },
      {
        id: 4,
        name: 'Adulte',
        description: 'Perfectionnement et parcours',
        ageMin: 24,
        ageMax: null,
        requiredSkills: [],
      },
    ];

    function quizOptions(): string[] {
      return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.quiz-opt .quiz-opt-text'),
      ).map((el) => el.textContent?.trim() ?? '');
    }

    it('propose les tranches d’âge du référentiel, et une seule question', () => {
      loadOk();

      expect(quizOptions()).toEqual([
        '0 – 5 mois',
        '6 – 12 mois',
        '12 – 24 mois',
        '24 mois et plus',
      ]);
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      // La question d'objectif n'a aucun répondant dans le modèle : elle n'est plus posée.
      expect(text).not.toContain('objectif principal');
      expect(text).not.toContain('Question 1 / 2');
    });

    it('recommande un cours qui existe, avec le texte du référentiel', () => {
      vi.useFakeTimers();
      try {
        loadOk(withDescriptions);

        component.selectType(withDescriptions[0]);
        vi.advanceTimersByTime(400);
        fixture.detectChanges();

        const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
        expect(text).toContain('École du chiot');
        expect(text).toContain('Socialisation et premières bases');
        // Aucun des six titres inventés par l'ancienne table.
        expect(text).not.toContain('Sociabilisation');
        expect(text).not.toContain('Éducation canine');
        expect(text).not.toContain('Agility');
        expect(text).not.toContain('Éducation confirmé');
      } finally {
        vi.useRealTimers();
      }
    });

    /** Rien à proposer doit se DIRE : un questionnaire sans options se lirait comme une page cassée. */
    it('un référentiel vide ne laisse pas le questionnaire muet', () => {
      loadOk([]);

      expect(quizOptions()).toEqual([]);
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        "Aucun cours n'est publié pour le moment",
      );
    });
  });
});
