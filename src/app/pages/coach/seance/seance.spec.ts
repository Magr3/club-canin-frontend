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

  it('la validation envoie {dog:{id}, skill:{id}, acquisitionDate} SANS coach, puis recharge', () => {
    fixture.detectChanges();
    loadOk();

    component.onSelect(31, '2');
    fixture.detectChanges();
    component.validate(component.participants()[0]);

    const req = httpMock.expectOne(`${api}/acquired-skill`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.dog).toEqual({ id: 31 });
    expect(req.request.body.skill).toEqual({ id: 2 });
    // La date d'acquisition est celle de la séance (Contrat API), pas « aujourd'hui ».
    expect(req.request.body.acquisitionDate).toBe('2026-08-03');
    expect('coach' in req.request.body).toBe(false);

    // 201 → rechargement des participants + catalogue.
    req.flush({}, { status: 201, statusText: 'Created' });
    loadOk(seance({ participants: [participant({ acquiredSkills: [{ skillId: 2, name: 'Couché' }] })] }));

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Couché');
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

  it('un 403 affiche un message d’accès', () => {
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
    expect(text).toContain('Vous ne pouvez pas valider');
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
