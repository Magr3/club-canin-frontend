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

  /** Risponde alle due chiamate iniziali: partecipanti e catalogo competenze. */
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
    // Competenza acquisita + nota medica solo per Rex.
    expect(text).toContain('Assis');
    expect(text).toContain('Note médicale : Épaule sensible');

    const medical = (fixture.nativeElement as HTMLElement).querySelectorAll('.pc-medical');
    expect(medical.length).toBe(1);
  });

  it('le menu de validation exclut les compétences déjà acquises du chien', () => {
    fixture.detectChanges();
    // Rex ha già "Assis" (id 1): il menu propone solo Couché (2) e Rappel (3).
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
    // Coach e data li mette il server.
    expect('coach' in req.request.body).toBe(false);
    expect('acquisitionDate' in req.request.body).toBe(false);

    // 201 -> ricarica partecipanti e catalogo.
    req.flush({}, { status: 201, statusText: 'Created' });
    loadOk(seance({ participants: [participant({ acquiredSkills: [{ skillId: 2, name: 'Couché' }] })] }));

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Couché');
  });

  /**
   * Prima si mandava la data della séance: per una séance futura il backend rispondeva 400 (@PastOrPresent).
   * Ora non si manda nessuna data.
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
    // Il nome del campo tecnico non deve comparire.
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
    // 409 -> ricarica: la competenza ora è tra quelle acquisite.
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
    // La competenza è tra i chip e non è più nel menu.
    expect(text).toContain('Couché');
    const remaining = component.availableSkills(component.participants()[0]).map((s) => s.id);
    expect(remaining).toEqual([3]);
  });

  /**
   * Il 403 può avere due cause (non è il coach della séance, o è INACTIVE):
   * il messaggio di default le cita tutte e due.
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

  /** Se il server manda un messaggio, si mostra quello. */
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

  /** Se il catalogo non si carica si vede un errore, non "tutte le competenze sono acquisite". */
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
    // Il cane ha già l'unica competenza del catalogo: la lista è davvero vuota.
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
