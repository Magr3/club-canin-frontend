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

  /**
   * B4 : le formulaire validait, n'envoyait rien (`// TODO: inviare al backend`) et annonçait quand même
   * « Votre message a bien été envoyé ! ». Il n'existe aucun endpoint de contact : la promesse est
   * retirée, pas habillée.
   */
  it('ne présente aucun formulaire qui ferait croire à un envoi', () => {
    expect(html().querySelector('form')).toBeNull();
    expect(html().querySelectorAll('input').length).toBe(0);
    expect(html().querySelectorAll('textarea').length).toBe(0);
    expect(html().textContent).not.toContain('Envoyer le message');
    expect(html().textContent).not.toContain('a bien été envoyé');
  });

  /** À la place, les deux canaux qui existent vraiment : l'adresse publique et la messagerie interne. */
  it('propose les canaux réels : le mailto public et la messagerie de l’espace adhérent', () => {
    const mailto = html().querySelector('a[href^="mailto:"]');
    // La même adresse que le pied de page et que les coordonnées — aucune adresse inventée pour l'occasion.
    expect(mailto?.getAttribute('href')).toBe('mailto:contact@clubcanin.fr');

    const espace = Array.from(html().querySelectorAll('a')).find(
      (a) => a.getAttribute('href') === '/connexion',
    );
    expect(espace).toBeTruthy();
    expect(html().textContent).toContain('messagerie interne');
  });

  /**
   * B7 : deux pastilles Facebook/Instagram en `href="#"` (aucun compte derrière) et un cadre
   * « Carte interactive » qui n'a jamais contenu de carte.
   */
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
