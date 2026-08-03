import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicLayout } from './public-layout';

describe('PublicLayout', () => {
  let fixture: ComponentFixture<PublicLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /**
   * B5 : la colonne « Légal » du pied de page nommait trois documents — Règlement intérieur, Mentions
   * légales, Politique RGPD — derrière trois `href="#"`. Un menu qui promet des documents inexistants.
   */
  it('ne garde aucun lien mort dans le pied de page', () => {
    const dead = Array.from(html().querySelectorAll('a')).filter(
      (a) => a.getAttribute('href') === '#',
    );
    expect(dead.length).toBe(0);
    expect(html().textContent).not.toContain('Mentions légales');
    expect(html().textContent).not.toContain('Règlement intérieur');
    expect(html().textContent).not.toContain('Politique RGPD');
  });

  /** Les liens qui restent mènent quelque part : nav et pied de page pointent des routes réelles. */
  it('tous les liens restants portent une cible résolue', () => {
    const hrefs = Array.from(html().querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href).not.toBe('');
      expect(href).not.toBe('#');
    }
    expect(hrefs).toContain('/catalogue');
    expect(hrefs).toContain('/contact');
  });
});
