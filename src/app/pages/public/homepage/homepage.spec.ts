import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Homepage } from './homepage';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** I quattro tipi dei dati di prova (età in mesi, "Adulte" senza limite). */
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

  /** Risponde alle due chiamate iniziali: tipi di corso e catalogo. */
  function loadOk(types: CourseType[] = courseTypes): void {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course-type/list`).flush(types);
    httpMock.expectOne(`${api}/course/catalogue`).flush([]);
    fixture.detectChanges();
  }

  /** Le età sono in MESI (prima venivano mostrate in anni, e "Adulte" diventava "24 — null ans"). */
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

  /** Nessun numero inventato (istruttori, anno di fondazione, prezzi). */
  it('n’affiche aucun chiffre que le système ne connaît pas (moniteurs, année, tarif)', () => {
    loadOk();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('8 moniteurs');
    expect(text).not.toContain('2018');
    expect(text).not.toContain('Année de création');
    expect(text).not.toContain('Tarifs');
    expect(text).not.toContain("cours d'essai");
    // Il numero che resta viene dal catalogo.
    expect(text).toContain('Cours programmés');
  });

  /** Nessuna recensione: non esistono nel modello. */
  it('ne rend aucun témoignage : il n’y en a pas dans le modèle', () => {
    loadOk();

    const html = fixture.nativeElement as HTMLElement;
    const text = html.textContent ?? '';
    expect(html.querySelectorAll('.testi-quote').length).toBe(0);
    expect(text).not.toContain('Sophie L.');
    expect(text).not.toContain('Marc D.');
  });

  /** Se la chiamata fallisce si vede un errore con "riprova". */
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
   * Il quiz propone i tipi di corso veri (GET /course-type/list).
   * Prima aveva una tabella scritta a mano con corsi che il club non ha.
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
      // Non c'è più la domanda sull'obiettivo.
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
        // Nessuno dei vecchi titoli inventati.
        expect(text).not.toContain('Sociabilisation');
        expect(text).not.toContain('Éducation canine');
        expect(text).not.toContain('Agility');
        expect(text).not.toContain('Éducation confirmé');
      } finally {
        vi.useRealTimers();
      }
    });

    /** Nessun tipo di corso: il quiz mostra un messaggio. */
    it('un référentiel vide ne laisse pas le questionnaire muet', () => {
      loadOk([]);

      expect(quizOptions()).toEqual([]);
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        "Aucun cours n'est publié pour le moment",
      );
    });
  });
});
