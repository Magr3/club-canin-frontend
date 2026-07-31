import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminSeancesFormulaire } from './formulaire';
import {
  AdminCourseItem,
  AdminCourseTypeItem,
  CoachOption,
} from '../../../../core/course.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const type = (overrides: Partial<AdminCourseTypeItem> = {}): AdminCourseTypeItem => ({
  id: 2,
  name: 'Éducation débutant',
  ageMin: 6,
  ageMax: 12,
  ...overrides,
});

const coach = (overrides: Partial<CoachOption> = {}): CoachOption => ({
  id: 3,
  firstName: 'Marie',
  lastName: 'Dupont',
  status: 'ACTIVE',
  ...overrides,
});

const course = (overrides: Partial<AdminCourseItem> = {}): AdminCourseItem => ({
  id: 12,
  courseType: { id: 2, name: 'Éducation débutant' },
  date: '2026-03-29',
  startTime: '14:30:00',
  endTime: '15:30:00',
  coach: { id: 3, firstName: 'Marie', lastName: 'Dupont' },
  confirmedCount: 4,
  maxParticipants: 8,
  courseStatus: 'OPEN',
  ...overrides,
});

describe('AdminSeancesFormulaire', () => {
  let fixture: ComponentFixture<AdminSeancesFormulaire>;
  let component: AdminSeancesFormulaire;
  let httpMock: HttpTestingController;

  /** Monte le composant avec un éventuel paramètre de route `id` (mode édition). */
  async function setup(routeId: string | null = null): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AdminSeancesFormulaire],
      providers: [
        // Rotta stub : la redirection post-submit vers /admin/seances doit se résoudre sans NG04002.
        provideRouter([{ path: 'admin/seances', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => routeId } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminSeancesFormulaire);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  /** Résout le référentiel (types + coachs), et en édition la liste des séances. */
  function flushReferentiel(
    types: AdminCourseTypeItem[] = [type()],
    coaches: CoachOption[] = [coach()],
    courses?: AdminCourseItem[],
  ): void {
    httpMock.expectOne(`${api}/course-type/list`).flush(types);
    httpMock.expectOne(`${api}/coach/list`).flush(coaches);
    if (courses) {
      httpMock.expectOne(`${api}/course/list`).flush(courses);
    }
    fixture.detectChanges();
  }

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => httpMock.verify());

  it('à la création, le submit envoie {courseType,coach,date,startTime,endTime,maxParticipants,courseStatus}', async () => {
    await setup();
    flushReferentiel();

    component.form.setValue({
      courseTypeId: 2,
      maxParticipants: 8,
      date: '2026-03-29',
      startTime: '14:30',
      endTime: '15:30',
      courseStatus: 'OPEN',
      coachId: 3,
    });
    component.submit();

    const req = httpMock.expectOne(`${api}/course`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      courseType: { id: 2 },
      coach: { id: 3 },
      date: '2026-03-29',
      startTime: '14:30',
      endTime: '15:30',
      maxParticipants: 8,
      courseStatus: 'OPEN',
    });
    req.flush({ id: 99, courseStatus: 'OPEN', cancelledReservations: 0 });
  });

  it('le select coach exclut les INACTIVE', async () => {
    await setup();
    flushReferentiel(
      [type()],
      [coach({ id: 3, status: 'ACTIVE' }), coach({ id: 4, firstName: 'Luc', lastName: 'Petit', status: 'INACTIVE' })],
    );

    const options = html().querySelectorAll('#coach option');
    // 1 placeholder + le seul coach ACTIVE
    expect(options.length).toBe(2);
    expect(html().textContent).toContain('Marie Dupont');
    expect(html().textContent).not.toContain('Luc Petit');
  });

  it('une réponse 422 (coach INACTIVE) affiche le message de désactivation', async () => {
    await setup();
    flushReferentiel();

    component.form.setValue({
      courseTypeId: 2,
      maxParticipants: 8,
      date: '2026-03-29',
      startTime: '14:30',
      endTime: '15:30',
      courseStatus: 'OPEN',
      coachId: 3,
    });
    component.submit();

    httpMock
      .expectOne(`${api}/course`)
      .flush({ code: 'INACTIVE_COACH' }, { status: 422, statusText: 'Unprocessable Entity' });
    fixture.detectChanges();

    expect(html().textContent).toContain('désactivé');
    expect(component.submitting()).toBe(false);
  });

  it('le select statut ne propose pas « Annulé » (déféré au 37h)', async () => {
    await setup();
    flushReferentiel();

    const values = Array.from(html().querySelectorAll('#statut option')).map(
      (o) => (o as HTMLOptionElement).value,
    );
    expect(values).toEqual(['OPEN', 'COMPLETED']);
    expect(html().textContent).not.toContain('Annulé');
  });

  it('en modification, pré-remplit le formulaire, verrouille le type et fait un PUT', async () => {
    await setup('12');
    flushReferentiel([type()], [coach()], [course({ id: 12, maxParticipants: 10 })]);

    expect(component.isEdit()).toBe(true);
    expect(component.form.controls.courseTypeId.value).toBe(2);
    expect(component.form.controls.courseTypeId.disabled).toBe(true);
    expect(component.form.controls.maxParticipants.value).toBe(10);
    expect(component.form.controls.startTime.value).toBe('14:30');

    component.submit();

    const req = httpMock.expectOne(`${api}/course/12`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({
      id: 12,
      courseType: { id: 2 },
      coach: { id: 3 },
      maxParticipants: 10,
      courseStatus: 'OPEN',
    });
    req.flush({ id: 12, courseStatus: 'OPEN', cancelledReservations: 0 });
  });

  it('en modification d’une séance annulée, bloque le formulaire (annulation déférée au 37h)', async () => {
    await setup('12');
    flushReferentiel([type()], [coach()], [course({ id: 12, courseStatus: 'CANCELLED' })]);

    expect(component.blocked()).toBe(true);
    expect(html().textContent).toContain('annulée');
    expect(html().querySelector('form')).toBeNull();
  });

  it('affiche l’age-preview en lecture seule à partir du type sélectionné', async () => {
    await setup();
    flushReferentiel([type({ id: 2, ageMin: 6, ageMax: 12 })]);

    component.form.controls.courseTypeId.setValue(2);
    fixture.detectChanges();

    expect(component.agePreviewLabel()).toBe('6 – 12 mois');
    expect(html().querySelector('.age-preview')?.textContent).toContain('6 – 12 mois');
  });

  it('un formulaire incomplet ne déclenche aucune requête et marque les champs', async () => {
    await setup();
    flushReferentiel();

    component.submit();

    expect(component.form.controls.courseTypeId.touched).toBe(true);
    httpMock.expectNone(`${api}/course`);
  });

  it('refuse une heure de fin antérieure à l’heure de début (validation croisée)', async () => {
    await setup();
    flushReferentiel();

    component.form.setValue({
      courseTypeId: 2,
      maxParticipants: 8,
      date: '2026-03-29',
      startTime: '15:30',
      endTime: '14:30',
      courseStatus: 'OPEN',
      coachId: 3,
    });

    expect(component.form.hasError('timeOrder')).toBe(true);
    component.submit();
    httpMock.expectNone(`${api}/course`);
  });

  it('redirige vers la liste après une création réussie', async () => {
    await setup();
    flushReferentiel();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      courseTypeId: 2,
      maxParticipants: 8,
      date: '2026-03-29',
      startTime: '14:30',
      endTime: '15:30',
      courseStatus: 'OPEN',
      coachId: 3,
    });
    component.submit();
    httpMock.expectOne(`${api}/course`).flush({ id: 99, courseStatus: 'OPEN', cancelledReservations: 0 });

    expect(navigate).toHaveBeenCalledWith('/admin/seances');
  });
});
