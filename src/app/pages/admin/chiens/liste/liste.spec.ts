import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminChiensListe } from './liste';
import { AdminDogItem } from '../../../../core/dog.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const dog = (overrides: Partial<AdminDogItem> = {}): AdminDogItem => ({
  id: 31,
  name: 'Nala',
  breed: { name: 'Border Collie' },
  sex: 'FEMALE',
  ageInMonths: 4,
  medicalNotes: null,
  owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' },
  ...overrides,
});

describe('AdminChiensListe', () => {
  let fixture: ComponentFixture<AdminChiensListe>;
  let component: AdminChiensListe;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminChiensListe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminChiensListe);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(dogs: AdminDogItem[]): void {
    httpMock.expectOne(`${api}/dog/list`).flush(dogs);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les N chiens mockés avec nom et race', () => {
    fixture.detectChanges();
    flush([
      dog({ id: 31, name: 'Nala', breed: { name: 'Border Collie' } }),
      dog({ id: 32, name: 'Rex', breed: { name: 'Labrador' } }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(text()).toContain('Nala');
    expect(text()).toContain('Border Collie');
    expect(text()).toContain('Rex');
  });

  it('dérive la catégorie de l’âge : Chiot (<5m), Junior (5m–2a), Adulte (2a+)', () => {
    fixture.detectChanges();
    flush([
      dog({ id: 1, name: 'Bebe', ageInMonths: 4 }),
      dog({ id: 2, name: 'Milo', ageInMonths: 8 }),
      dog({ id: 3, name: 'Zoe', ageInMonths: 30 }),
    ]);

    expect(text()).toContain('Chiot');
    expect(text()).toContain('Junior');
    expect(text()).toContain('Adulte');
  });

  it('filtre par catégorie dérivée (Juniors)', () => {
    fixture.detectChanges();
    flush([
      dog({ id: 1, name: 'Bebe', ageInMonths: 4 }),
      dog({ id: 2, name: 'Milo', ageInMonths: 8 }),
      dog({ id: 3, name: 'Zoe', ageInMonths: 30 }),
    ]);

    component.setFilter('junior');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Milo');
    expect(text()).not.toContain('Bebe');
  });

  it('affiche « — » quand medicalNotes est null', () => {
    fixture.detectChanges();
    flush([dog({ id: 1, name: 'Nala', medicalNotes: null })]);

    const cell = (fixture.nativeElement as HTMLElement).querySelector('.medical-note');
    expect(cell?.textContent?.trim()).toBe('—');
  });

  it('la recherche filtre sur le nom, la race et le propriétaire', () => {
    fixture.detectChanges();
    flush([
      dog({ id: 1, name: 'Nala', breed: { name: 'Border Collie' }, owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' } }),
      dog({ id: 2, name: 'Rex', breed: { name: 'Labrador' }, owner: { id: 7, firstName: 'Marc', lastName: 'Leroy' } }),
    ]);

    component.onSearch('leroy');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Rex');
  });

  it('le lien propriétaire pointe vers sa fiche adhérent (37c)', () => {
    fixture.detectChanges();
    flush([dog({ id: 31, owner: { id: 42, firstName: 'Sophie', lastName: 'Laurent' } })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.owner-link');
    expect(link?.getAttribute('href')).toBe('/admin/adherents/42');
  });

  it('« Voir » pointe vers la fiche du chien ; ni Modifier ni Supprimer (lecture seule)', () => {
    fixture.detectChanges();
    flush([dog({ id: 31 })]);

    const actions = (fixture.nativeElement as HTMLElement).querySelectorAll('.actions-cell a');
    // Une seule action : Voir → fiche. La maquette a Modifier/Supprimer, non implémentés (sola lettura).
    expect(actions.length).toBe(1);
    expect(actions[0].getAttribute('href')).toBe('/admin/chiens/31');
    expect(text()).not.toContain('Modifier');
    expect(text()).not.toContain('Supprimer');
  });

  it('affiche l’empty-state quand aucun chien ne correspond au filtre', () => {
    fixture.detectChanges();
    flush([dog({ id: 1, ageInMonths: 4 })]);

    component.setFilter('adulte');
    fixture.detectChanges();

    expect(text()).toContain('Aucun chien ne correspond');
  });

  it('affiche un message d’erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/dog/list`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les chiens');
  });
});
