import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NosCours } from './nos-cours';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Les types du jeu d'essai : bornes EN MOIS, « Adulte » sans borne haute (ageMax null). */
const courseTypes: CourseType[] = [
  {
    id: 1,
    name: 'École du chiot',
    description: 'Sociabilisation et premiers apprentissages par le jeu.',
    ageMin: 0,
    ageMax: 5,
    requiredSkills: [],
  },
  {
    id: 4,
    name: 'Adulte',
    description: 'Obéissance avancée pour les binômes confirmés.',
    ageMin: 24,
    ageMax: null,
    requiredSkills: [],
  },
];

describe('NosCours', () => {
  let fixture: ComponentFixture<NosCours>;
  let component: NosCours;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NosCours],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(NosCours);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return html().textContent ?? '';
  }

  function loadOk(types: CourseType[] = courseTypes): void {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course-type/list`).flush(types);
    fixture.detectChanges();
  }

  /**
   * Le défaut : la page rendait cinq cartes écrites en dur (`const COURSES`) avec la typographie des
   * données réelles. Elle lit désormais le référentiel public.
   */
  it('rend les types de cours du backend, pas des cartes écrites en dur', () => {
    loadOk();

    const cards = html().querySelectorAll('.course-card');
    expect(cards.length).toBe(2);
    expect(text()).toContain('École du chiot');
    expect(text()).toContain('Sociabilisation et premiers apprentissages par le jeu.');
    expect(text()).toContain('Adulte');
    // Les cinq titres inventés ont disparu avec les cartes en dur.
    expect(text()).not.toContain('Les premiers pas vers le monde');
    expect(text()).not.toContain('Rappel, marche, obéissance');
  });

  /**
   * Durée, capacité et horaires sont des attributs de la SÉANCE (`startTime`/`endTime`,
   * `maxParticipants`), pas du type : la page les affichait comme des propriétés du cours, sans qu'aucune
   * ne vienne — ni ne puisse venir — du backend.
   */
  it("n'affiche aucune durée, capacité ou horaire : ce sont des attributs de la séance", () => {
    loadOk();

    expect(text()).not.toContain('45 min');
    expect(text()).not.toContain('chiots max');
    expect(text()).not.toContain('chiens max');
    expect(text()).not.toMatch(/Samedi \d{1,2}h/);
    expect(text()).not.toContain('Durée');
    expect(text()).not.toContain('Groupe');
    // Le renvoi vers la surface qui les connaît, séance par séance.
    expect(html().querySelector('.course-link')?.getAttribute('href')).toBe('/catalogue');
  });

  /** Troisième surface à utiliser `ageLabel` : les bornes sont en MOIS, `ageMax` nullable. */
  it('rend les tranches d’âge en MOIS via ageLabel, sans jamais « null » ni « ans »', () => {
    loadOk();

    const ages = Array.from(html().querySelectorAll('.course-detail .value')).map((el) =>
      el.textContent?.trim(),
    );
    expect(ages).toEqual(['0 – 5 mois', '24 mois et plus']);
    expect(text()).not.toContain('null');
    expect(text()).not.toContain(' ans');
  });

  /**
   * B1 : la FAQ annonçait « L'annulation est gratuite jusqu'à 48h avant le cours. Au-delà, le cours est
   * comptabilisé. » — `BookingPolicy` ne connaît aucun seuil et `cancel()` ne regarde pas la date.
   */
  it("n'annonce aucun délai d'annulation : le domaine n'en connaît aucun", () => {
    loadOk();

    expect(text()).not.toContain('48h');
    expect(text()).not.toContain('comptabilisé');
    const annulation = component.faqs.find((f) => f.q.includes('annuler'));
    expect(annulation?.a).toContain('ni délai ni frais');
  });

  /** Aucune promesse que l'application ne tient : ni certificat vétérinaire, ni report de séance. */
  it('ne promet ni certificat vétérinaire ni report de séance', () => {
    loadOk();

    expect(text()).not.toContain('certificat');
    expect(text()).not.toContain('vacciné');
    expect(text()).not.toContain('reporté');
  });

  /**
   * Une erreur avalée laisserait une page vide qui se lit comme « le club ne propose aucun cours » :
   * c'est le défaut A1bis, sur la vitrine.
   */
  it('une erreur de chargement est dite, pas avalée, et se rejoue', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(`${api}/course-type/list`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les cours');
    expect(html().querySelectorAll('.course-card').length).toBe(0);

    (html().querySelector('.state-error button') as HTMLButtonElement).click();
    httpMock.expectOne(`${api}/course-type/list`).flush(courseTypes);
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(html().querySelectorAll('.course-card').length).toBe(2);
  });

  it('un référentiel vide le dit, au lieu de rendre une page muette', () => {
    loadOk([]);

    expect(text()).toContain("Aucun type de cours n'est publié");
  });
});
