import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Contact } from './contact';

describe('Contact', () => {
  let fixture: ComponentFixture<Contact>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Contact],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Contact);
    fixture.detectChanges();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** Nessun form di contatto: non c'è un endpoint per inviarlo. */
  it('ne présente aucun formulaire qui ferait croire à un envoi', () => {
    expect(html().querySelector('form')).toBeNull();
    expect(html().querySelectorAll('input').length).toBe(0);
    expect(html().querySelectorAll('textarea').length).toBe(0);
    expect(html().textContent).not.toContain('Envoyer le message');
    expect(html().textContent).not.toContain('a bien été envoyé');
  });

  /** Al suo posto: l'email del club e la messaggistica interna. */
  it('propose les canaux réels : le mailto public et la messagerie de l’espace adhérent', () => {
    const mailto = html().querySelector('a[href^="mailto:"]');
    // Stessa email del footer.
    expect(mailto?.getAttribute('href')).toBe('mailto:contact@clubcanin.fr');

    const espace = Array.from(html().querySelectorAll('a')).find(
      (a) => a.getAttribute('href') === '/connexion',
    );
    expect(espace).toBeTruthy();
    expect(html().textContent).toContain('messagerie interne');
  });

  /** Nessun link vuoto (social) e nessun riquadro mappa vuoto. */
  it('ne garde aucun lien mort ni placeholder de carte', () => {
    const deadLinks = Array.from(html().querySelectorAll('a')).filter(
      (a) => a.getAttribute('href') === '#',
    );
    expect(deadLinks.length).toBe(0);
    expect(html().textContent).not.toContain('Facebook');
    expect(html().textContent).not.toContain('Instagram');
    expect(html().textContent).not.toContain('Carte interactive');
  });
});
