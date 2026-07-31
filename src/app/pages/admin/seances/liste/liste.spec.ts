import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminSeancesListe } from './liste';
import { AdminCourseItem, AdminCourseTypeItem } from '../../../../core/course.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

/** Une date ISO à N jours d'aujourd'hui (positif = futur), pour tester les filtres de date. */
function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

const course = (overrides: Partial<AdminCourseItem> = {}): AdminCourseItem => ({
  id: 12,
  courseType: { id: 2, name: 'Éducation débutant' },
  date: isoOffset(7),
  startTime: '14:30:00',
  endTime: '15:30:00',
  coach: { id: 3, firstName: 'Marie', lastName: 'Dupont' },
  confirmedCount: 7,
  maxParticipants: 8,
  courseStatus: 'OPEN',
  ...overrides,
});

const type = (overrides: Partial<AdminCourseTypeItem> = {}): AdminCourseTypeItem => ({
  id: 2,
  name: 'Éducation débutant',
  ageMin: 6,
  ageMax: 12,
  ...overrides,
});

describe('AdminSeancesListe', () => {
  let fixture: ComponentFixture<AdminSeancesListe>;
  let component: AdminSeancesListe;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSeancesListe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminSeancesListe);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(courses: AdminCourseItem[], types: AdminCourseTypeItem[] = [type()]): void {
    httpMock.expectOne(`${api}/course/list`).flush(courses);
    httpMock.expectOne(`${api}/course-type/list`).flush(types);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les séances (passées et futures) avec occupation X/Y et badges de statut', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoOffset(-10), courseStatus: 'COMPLETED', confirmedCount: 8 }),
      course({ id: 2, date: isoOffset(5), courseStatus: 'OPEN', confirmedCount: 3 }),
      course({ id: 3, date: isoOffset(3), courseStatus: 'CANCELLED', confirmedCount: 0 }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
    expect(text()).toContain('8/8');
    expect(text()).toContain('3/8');
    expect(text()).toContain('Terminé');
    expect(text()).toContain('Ouvert');
    expect(text()).toContain('Annulé');
  });

  it('filtre « À venir » ne garde que les séances à date ≥ aujourd’hui', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoOffset(-5) }),
      course({ id: 2, date: isoOffset(5) }),
    ]);

    component.setFilter('avenir');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
  });

  it('filtre « Passées » ne garde que les séances antérieures à aujourd’hui', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoOffset(-5) }),
      course({ id: 2, date: isoOffset(5) }),
    ]);

    component.setFilter('passees');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
  });

  it('filtre « Complètes » ne garde que les séances confirmedCount == maxParticipants', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, confirmedCount: 8, maxParticipants: 8 }),
      course({ id: 2, confirmedCount: 3, maxParticipants: 8 }),
    ]);

    component.setFilter('completes');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
  });

  it('la recherche filtre sur le type et le coach', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, courseType: { id: 2, name: 'Éducation débutant' } }),
      course({ id: 2, courseType: { id: 3, name: 'Agility' }, coach: { id: 4, firstName: 'Paul', lastName: 'Roux' } }),
    ]);

    component.onSearch('paul');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Agility');
  });

  it('rend les cartes « Types de cours » avec la tranche d’âge et le compte dérivé', () => {
    fixture.detectChanges();
    flush(
      [course({ id: 1, courseType: { id: 2, name: 'Éducation débutant' } }), course({ id: 2, courseType: { id: 2, name: 'Éducation débutant' } })],
      [type({ id: 2, name: 'Éducation débutant', ageMin: 6, ageMax: 12 })],
    );

    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('.type-card');
    expect(cards.length).toBe(1);
    expect(text()).toContain('6 – 12 mois');
    // deux séances de ce type → compte = 2
    expect(cards[0].querySelector('.type-count')?.textContent?.trim()).toBe('2');
  });

  it('formate la tranche d’âge « et plus » quand ageMax est null', () => {
    fixture.detectChanges();
    flush([], [type({ id: 5, name: 'Socialisation', ageMin: 3, ageMax: null })]);

    expect(text()).toContain('3 mois et plus');
  });

  it('« Planifier une séance » pointe vers le formulaire (37g)', () => {
    fixture.detectChanges();
    flush([course()]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('.btn-primary');
    expect(link?.getAttribute('href')).toBe('/admin/seances/nouvelle');
  });

  it('les actions de ligne « Voir/Modifier » pointent vers le formulaire (37g)', () => {
    fixture.detectChanges();
    flush([course({ id: 42 })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.action-btn');
    expect(link?.getAttribute('href')).toBe('/admin/seances/42/modifier');
  });

  it('« Nouveau type de cours » est présent mais désactivé (D5)', () => {
    fixture.detectChanges();
    flush([course()]);

    const btn = (fixture.nativeElement as HTMLElement).querySelector(
      '.btn-outline',
    ) as HTMLButtonElement | null;
    expect(btn?.disabled).toBe(true);
  });

  it('affiche un message d’erreur si le chargement échoue', () => {
    fixture.detectChanges();
    // course-type/list résout d'abord ; l'erreur sur course/list fait échouer le forkJoin sans
    // laisser de requête annulée en suspens.
    httpMock.expectOne(`${api}/course-type/list`).flush([type()]);
    httpMock.expectOne(`${api}/course/list`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les séances');
  });
});
