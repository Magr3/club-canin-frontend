import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachSeance } from './seance';
import { SeanceParticipant, SeanceParticipants } from '../../../core/course.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const participant = (overrides: Partial<SeanceParticipant> = {}): SeanceParticipant => ({
  dogId: 31,
  name: 'Rex',
  sex: 'MALE',
  ageInMonths: 30,
  breed: { name: 'Berger' },
  medicalNotes: null,
  owner: { id: 5, firstName: 'Alice', lastName: 'Durand' },
  acquiredSkills: [{ skillId: 1, name: 'Assis' }],
  ...overrides,
});

const seance = (overrides: Partial<SeanceParticipants> = {}): SeanceParticipants => ({
  id: 12,
  date: '2026-08-03',
  courseType: { id: 2, name: 'Adulte' },
  confirmedCount: 2,
  maxParticipants: 8,
  participants: [participant()],
  ...overrides,
});

const catalog: Skill[] = [
  { id: 1, name: 'Assis' },
  { id: 2, name: 'Couché' },
  { id: 3, name: 'Rappel' },
];

describe('CoachSeance', () => {
  let fixture: ComponentFixture<CoachSeance>;
  let component: CoachSeance;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoachSeance],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '12' }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CoachSeance);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Répond aux deux appels du chargement : participants (12) puis catalogue des compétences. */
  function loadOk(data: SeanceParticipants = seance(), skills: Skill[] = catalog): void {
    httpMock.expectOne(`${api}/course/12/participants`).flush(data);
    httpMock.expectOne(`${api}/skill/list`).flush(skills);
    fixture.detectChanges();
  }

  it('rend les participants, la note médicale conditionnelle et les chips de compétences', () => {
    fixture.detectChanges();
    loadOk(
      seance({
        participants: [
          participant({ medicalNotes: 'Épaule sensible' }),
          participant({ dogId: 32, name: 'Nala', medicalNotes: null, acquiredSkills: [] }),
        ],
      }),
    );

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Rex');
    expect(text).toContain('Nala');
    // Chip de compétence acquise + note médicale seulement pour Rex.
    expect(text).toContain('Assis');
    expect(text).toContain('Note médicale : Épaule sensible');

    const medical = (fixture.nativeElement as HTMLElement).querySelectorAll('.pc-medical');
    expect(medical.length).toBe(1);
  });

  it('le menu de validation exclut les compétences déjà acquises du chien', () => {
    fixture.detectChanges();
    // Rex a déjà « Assis » (id 1) → le menu ne doit proposer que Couché (2) et Rappel (3).
    loadOk();

    const options = component.availableSkills(component.participants()[0]).map((s) => s.id);
    expect(options).toEqual([2, 3]);
  });

  it('la validation envoie {dog:{id}, skill:{id}} SANS coach NI acquisitionDate, puis recharge', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    const req = httpMock.expectOne(`${api}/acquired-skill`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.dog).toEqual({ id: 31 });
    expect(req.request.body.skill).toEqual({ id: 2 });
    // coach ET date sont posés par le serveur : ni l'un ni l'autre ne part du client.
    expect('coach' in req.request.body).toBe(false);
    expect('acquisitionDate' in req.request.body).toBe(false);

    // 201 → rechargement des participants + catalogue.
    req.flush({}, { status: 201, statusText: 'Created' });
    loadOk(seance({ participants: [participant({ acquiredSkills: [{ skillId: 2, name: 'Couché' }] })] }));

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Couché');
  });

  /**
   * Le défaut : le FE envoyait la date DE LA SÉANCE, donc une date future pour tout le planning du coach,
   * que le backend refusait en 400 (@PastOrPresent). La séance est ici volontairement dans le futur : la
   * requête ne doit porter aucune date, de sorte que la date de la séance ne puisse plus rien casser.
   */
  it('une séance FUTURE n’envoie toujours aucune date (le 400 systématique ne peut plus se produire)', () => {
    fixture.detectChanges();
    loadOk(seance({ date: '2099-12-31' }));

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    const req = httpMock.expectOne(`${api}/acquired-skill`);
    expect(req.request.body).toEqual({ dog: { id: 31 }, skill: { id: 2 } });
    req.flush({}, { status: 201, statusText: 'Created' });
    loadOk();
  });

  it('un 400 affiche un message d’interface, pas la chaîne brute de bean-validation', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    httpMock.expectOne(`${api}/acquired-skill`).flush(
      { message: 'acquisitionDate : doit être une date dans le passé ou dans le présent' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('La validation a été refusée');
    // Le nom du champ technique ne doit jamais atteindre l'écran du coach.
    expect(text).not.toContain('acquisitionDate');
  });

  it('un 409 affiche « déjà acquise », recharge et retire l’option du menu (non reproposée)', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    httpMock
      .expectOne(`${api}/acquired-skill`)
      .flush({ message: 'déjà' }, { status: 409, statusText: 'Conflict' });
    // 409 → rechargement : le serveur renvoie la compétence désormais parmi les acquises.
    loadOk(
      seance({
        participants: [
          participant({
            acquiredSkills: [
              { skillId: 1, name: 'Assis' },
              { skillId: 2, name: 'Couché' },
            ],
          }),
        ],
      }),
    );

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text.toLowerCase()).toContain('déjà acquise');
    // La compétence passe en chip et disparaît des compétences validables (plus reproposée).
    expect(text).toContain('Couché');
    const remaining = component.availableSkills(component.participants()[0]).map((s) => s.id);
    expect(remaining).toEqual([3]);
  });

  /**
   * **Le défaut du ticket 51.** Deux causes sous le même 403 — séance dont on n'est pas titulaire, ou
   * compte coach INACTIVE — et le message n'en désignait qu'une. Le serveur, lui, n'en désigne aucune :
   * le 403 est nu (axe §3). Tant qu'il se tait, le repli nomme les deux ; c'est la même règle que le
   * 49/B0 appliquée là où elle manquait.
   */
  it('un 403 refuse sans réduire la cause à une seule', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    httpMock
      .expectOne(`${api}/acquired-skill`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Validation refusée');
    expect(text).toContain('n’est plus actif');
  });

  /** Et si le serveur finit par nommer la cause, c'est lui qu'on lit — sans retoucher le composant. */
  it('un 403 porteur d’un message affiche celui du serveur', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    httpMock
      .expectOne(`${api}/acquired-skill`)
      .flush(
        { message: 'Vous n’êtes pas le moniteur de cette séance.' },
        { status: 403, statusText: 'Forbidden' },
      );
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Vous n’êtes pas le moniteur de cette séance.');
  });

  /**
   * Le défaut : l'erreur du catalogue était avalée (`error: () => skills.set([])`), donc une liste vide
   * par échec réseau devenait indiscernable d'une liste vide par tout-acquis — et l'écran affirmait
   * « Toutes les compétences du catalogue sont acquises », ce qui était FAUX.
   */
  it('un échec du catalogue affiche une erreur et JAMAIS « toutes les compétences sont acquises »', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/12/participants`).flush(seance());
    httpMock.expectOne(`${api}/skill/list`).flush(null, {
      status: 500,
      statusText: 'Server Error',
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Catalogue des compétences indisponible');
    expect(text).not.toContain('Toutes les compétences du catalogue sont acquises');
  });

  it('« toutes acquises » ne s’affiche que si le catalogue a VRAIMENT répondu et est épuisé', () => {
    fixture.detectChanges();
    // Le chien possède déjà l'unique compétence du catalogue : la liste est vide pour de bon.
    loadOk(seance(), [{ id: 1, name: 'Assis' }]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Toutes les compétences du catalogue sont acquises');
    expect(text).not.toContain('Catalogue des compétences indisponible');
  });

  it('« Réessayer » relance le catalogue et efface l’état d’erreur', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/12/participants`).flush(seance());
    httpMock.expectOne(`${api}/skill/list`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(component.skillsError()).toBe(true);

    component.loadSkills();
    httpMock.expectOne(`${api}/skill/list`).flush(catalog);
    fixture.detectChanges();

    expect(component.skillsError()).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Catalogue des compétences indisponible');
  });

  it('un chargement 403 affiche un message d’accès sans participants', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/12/participants`).flush(null, {
      status: 403,
      statusText: 'Forbidden',
    });
    httpMock.expectOne(`${api}/skill/list`).flush(catalog);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Vous n’avez pas accès à cette séance');
  });
});
