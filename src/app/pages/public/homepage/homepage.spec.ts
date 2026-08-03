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
});
