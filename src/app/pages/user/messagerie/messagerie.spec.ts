import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { Messagerie } from './messagerie';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const summary = (overrides: Partial<ThreadSummary> = {}): ThreadSummary => ({
  id: 7,
  interlocutor: { displayName: 'Alice Durand', role: 'MEMBER' },
  lastMessageAt: '2026-07-28T10:00:00',
  lastMessageFromMe: false,
  hasNew: true,
  ...overrides,
});

const detail = (overrides: Partial<ThreadDetail> = {}): ThreadDetail => ({
  id: 7,
  interlocutor: { displayName: 'Alice Durand', role: 'MEMBER' },
  hasNew: false,
  messages: [{ id: 1, content: 'Bonjour', sentAt: '2026-07-28T10:00:00', senderName: 'Alice', mine: false }],
  ...overrides,
});

describe('Messagerie', () => {
  let fixture: ComponentFixture<Messagerie>;
  let component: Messagerie;
  let httpMock: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  /** Monte le composant avec une base de routes donnée (membre `/messagerie` par défaut, coach sinon). */
  function setup(basePath?: string): void {
    paramMap$ = new BehaviorSubject(convertToParamMap({}));
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    TestBed.configureTestingModule({
      imports: [Messagerie],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$,
            queryParamMap: queryParamMap$,
            snapshot: { data: basePath ? { basePath } : {} },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(Messagerie);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  afterEach(() => {
    fixture.destroy();
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  /** Init : GET /thread (liste des conversations) répondu avec `list`. */
  function initThreads(list: ThreadSummary[] = [summary()]): void {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/thread`).flush(list);
    fixture.detectChanges();
  }

  it('rend les conversations mockées', () => {
    setup();
    initThreads([summary(), summary({ id: 8, interlocutor: { displayName: 'Paul Martin', role: 'COACH' } })]);

    expect(component.threads().length).toBe(2);
    expect(text()).toContain('Alice Durand');
    expect(text()).toContain('Paul Martin');
  });

  it('ouvre la rubrique et rend les contacts mockés (GET /contacts)', () => {
    setup();
    initThreads();

    component.openRubrica();
    httpMock.expectOne(`${api}/contacts`).flush([
      { id: 5, displayName: 'Alice Durand', role: 'MEMBER' },
      { id: 6, displayName: 'Administration', role: 'ADMIN' },
    ] satisfies Contact[]);
    fixture.detectChanges();

    expect(component.contacts().length).toBe(2);
    expect(text()).toContain('Administration');
  });

  it('premier message (POST /messages) : crée le fil puis navigue vers la base membre', () => {
    setup();
    initThreads([]);

    // Mode composition via ?compose=5 (lien externe « Message »).
    queryParamMap$.next(convertToParamMap({ compose: '5', name: 'Alice Durand' }));
    expect(component.mode()).toBe('compose');

    component.draft = 'Bonjour Alice';
    component.send();

    const post = httpMock.expectOne(`${api}/messages`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ recipientId: 5, content: 'Bonjour Alice' });
    post.flush({ threadId: 42, message: { id: 1, content: 'Bonjour Alice', sentAt: '2026-07-28T11:00:00', senderName: 'Moi', mine: true } });

    // loadThreads() est ré-appelé après l'envoi.
    httpMock.expectOne(`${api}/thread`).flush([]);
    // Navigation vers le fil fraîchement créé, sous la base membre.
    expect(navigate).toHaveBeenCalledWith(['/messagerie', 42]);
  });

  it('message dans un fil ouvert (POST /thread/:id/message) : ajout optimiste', () => {
    setup();
    initThreads();

    // Ouverture du fil 7 via le paramMap.
    paramMap$.next(convertToParamMap({ id: '7' }));
    httpMock.expectOne(`${api}/thread/7`).flush(detail());
    fixture.detectChanges();
    expect(component.mode()).toBe('thread');

    component.draft = 'Ravi de vous lire';
    component.send();

    const post = httpMock.expectOne(`${api}/thread/7/message`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ content: 'Ravi de vous lire' });
    post.flush({ id: 2, content: 'Ravi de vous lire', sentAt: '2026-07-28T12:00:00', senderName: 'Moi', mine: true });

    // loadThreads() ré-appelé après l'envoi.
    httpMock.expectOne(`${api}/thread`).flush([summary()]);
    expect(component.thread()?.messages.map((m) => m.content)).toContain('Ravi de vous lire');
  });

  it('deep-link ?compose= : aucun rôle affiché (ni libellé, ni teinte) tant que le fil n’existe pas', () => {
    setup();
    initThreads([]);

    // Le lien « Envoyer un message » d'une fiche adhérent vise un MEMBRE : l'URL ne porte pas le rôle,
    // et le composant ne doit pas l'inventer (45). Le rôle réel arrivera du serveur dès le 1er envoi.
    queryParamMap$.next(convertToParamMap({ compose: '5', name: 'Alice Durand' }));
    fixture.detectChanges();

    expect(component.mode()).toBe('compose');
    expect(component.compose()?.role).toBeUndefined();
    expect(text()).toContain('Alice Durand');
    // Ni « Moniteur » (libellé faux) ni « Membre » (deviné) : la ligne rôle est absente.
    expect(fixture.nativeElement.querySelector('.detail-role')).toBeNull();
    // La pastille non plus ne colore pas un rôle inventé : teinte neutre, pas la mauve du moniteur.
    const avatar = fixture.nativeElement.querySelector('.detail-avatar') as HTMLElement;
    expect(avatar.classList.contains('coach')).toBe(false);
    expect(avatar.classList.contains('neutral')).toBe(true);
  });

  it('choix depuis le répertoire : le rôle réel est affiché (il vient du serveur)', () => {
    setup();
    initThreads([]);

    component.openRubrica();
    httpMock.expectOne(`${api}/contacts`).flush([
      { id: 5, displayName: 'Alice Durand', role: 'MEMBER' },
    ] satisfies Contact[]);
    fixture.detectChanges();

    component.pickContact({ id: 5, displayName: 'Alice Durand', role: 'MEMBER' });
    fixture.detectChanges();

    // Ici le rôle est connu : on l'affiche, et « Membre » n'est pas « Moniteur ».
    const role = fixture.nativeElement.querySelector('.detail-role') as HTMLElement;
    expect(role.textContent).toContain('Membre');
    // La pastille dit la même chose que le libellé : le membre porte la teinte neutre, pas la mauve
    // du moniteur. Ce qui distingue ce cas du deep-link n'est donc pas la couleur mais la ligne
    // rôle — absente là-bas, présente ici.
    const avatar = fixture.nativeElement.querySelector('.detail-avatar') as HTMLElement;
    expect(avatar.classList.contains('coach')).toBe(false);
    expect(avatar.classList.contains('neutral')).toBe(true);
  });

  it('sous CoachLayout : la navigation utilise la base /coach/messagerie', () => {
    setup('/coach/messagerie');
    initThreads([]);

    queryParamMap$.next(convertToParamMap({ compose: '5', name: 'Alice Durand' }));
    component.draft = 'Bonjour';
    component.send();

    httpMock.expectOne(`${api}/messages`).flush({ threadId: 42, message: { id: 1, content: 'Bonjour', sentAt: '2026-07-28T11:00:00', senderName: 'Moi', mine: true } });
    httpMock.expectOne(`${api}/thread`).flush([]);

    // La base coach l'emporte : on ne renvoie PAS vers l'espace membre.
    expect(navigate).toHaveBeenCalledWith(['/coach/messagerie', 42]);
  });
});
