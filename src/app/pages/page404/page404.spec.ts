import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Page404 } from './page404';

describe('Page404', () => {
  let fixture: ComponentFixture<Page404>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Page404],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Page404);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  /**
   * Le défaut : le template d'échafaudage d'Angular, « page404 works! », jamais réécrit — en anglais,
   * sans style ni mise en page. C'est la page la plus facile à atteindre par accident (une URL mal tapée).
   */
  it('ne rend plus le template d’échafaudage d’Angular', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('works!');
  });

  it('annonce l’erreur en français', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('404');
    expect(text).toContain('Cette page n’existe pas');
  });

  /** Une 404 utile propose une sortie : le catalogue, porte d'entrée de la réservation. */
  it('offre un lien vers le catalogue et vers l’accueil', () => {
    const hrefs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );

    expect(hrefs).toContain('/catalogue');
    expect(hrefs).toContain('/');
  });
});
