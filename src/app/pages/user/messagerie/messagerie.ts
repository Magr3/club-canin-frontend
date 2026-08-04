import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription, combineLatest, interval } from 'rxjs';
import { MessagingService } from '../../../core/messaging.service';
import { apiErrorMessage } from '../../../core/api-error';
import {
  avatarClassOf,
  formatConversationWhen,
  formatMessageTime,
  initialsOf,
  roleLabelOf,
} from '../../../core/messaging-format';

/**
 * Recipient pré-sélectionné en mode composition (aucun thread encore : le 1er envoi le crée).
 * `role` est optionnel : il n'est connu que si la cible vient du répertoire. Sur un deep-link
 * `?compose=…` l'URL ne le porte pas — on l'omet plutôt que de le deviner, et l'en-tête n'affiche
 * alors ni libellé ni teinte de rôle. Dès le 1er envoi, le fil existe et le rôle vient du serveur.
 */
type ComposeTarget = { recipientId: number; displayName: string; role?: MessagingRole };

/**
 * Messagerie sécurisée à répertoire (08b). Layout 35/65 : à gauche la liste des conversations
 * (+ répertoire « Nouvelle conversation »), à droite le fil sélectionné. Deux routes, un seul
 * composant : `messagerie` (liste) et `messagerie/:id` (fil), afin que le panneau gauche persiste.
 *
 * Le panneau droit a trois modes : `empty` (rien de sélectionné), `thread` (fil chargé, avec polling
 * ~10 s) et `compose` (destinataire pré-sélectionné, pas encore de thread — le 1er envoi via
 * POST /messages le matérialise puis navigue vers messagerie/:threadId).
 *
 * Écarts assumés vs maquette (axes d'amélioration, non implémentés) : pas de badge nav, pas de « Vu »,
 * pas de « En ligne », pas de cloche. Seul indicateur conservé : le point non-lu par conversation (hasNew).
 * Écart délibéré en composition : la maquette montre le rôle sous le nom, mais sur un deep-link il est
 * inconnu — on l'omet (libellé et teinte) plutôt que de le deviner ; connu depuis le répertoire, il s'affiche.
 */
@Component({
  selector: 'app-messagerie',
  imports: [FormsModule],
  templateUrl: './messagerie.html',
  styleUrl: './messagerie.scss',
})
export class Messagerie implements OnInit, OnDestroy {
  private readonly messaging = inject(MessagingService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /**
   * Base des routes de messagerie sous laquelle ce composant est monté (`/messagerie` pour le membre,
   * `/coach/messagerie` pour le coach — ticket 21c). Lue depuis les `data` de la route pour que le même
   * composant, réutilisé sous CoachLayout, navigue vers /coach/messagerie/:id et non vers l'espace membre
   * (qui rejetterait un coach via roleGuard). Défaut `/messagerie` si non fournie (rétrocompat des tests).
   */
  private readonly basePath: string = this.route.snapshot.data['basePath'] ?? '/messagerie';

  // ── Liste des conversations (panneau gauche) ──
  readonly threads = signal<ThreadSummary[]>([]);
  readonly threadsLoading = signal(true);
  readonly threadsError = signal(false);
  readonly hasThreads = computed(() => this.threads().length > 0);

  // ── Répertoire « Nouvelle conversation » ──
  readonly rubricaOpen = signal(false);
  readonly contacts = signal<Contact[]>([]);
  readonly contactsLoading = signal(false);
  readonly contactsError = signal(false);

  // ── Panneau droit ──
  readonly currentThreadId = signal<number | null>(null);
  readonly thread = signal<ThreadDetail | null>(null);
  readonly threadLoading = signal(false);
  /** Message d'erreur (403/404) du fil, affiché tel quel dans le panneau droit. */
  readonly threadError = signal<string | null>(null);
  readonly compose = signal<ComposeTarget | null>(null);

  readonly mode = computed<'thread' | 'compose' | 'empty'>(() => {
    if (this.currentThreadId() !== null) return 'thread';
    if (this.compose() !== null) return 'compose';
    return 'empty';
  });

  /** La barre de saisie s'affiche en composition et sur un fil chargé (pas en vide/erreur/chargement). */
  readonly showInput = computed(
    () =>
      this.mode() === 'compose' ||
      (this.mode() === 'thread' && this.thread() !== null && this.threadError() === null),
  );

  // ── Saisie / envoi ──
  draft = '';
  readonly sending = signal(false);
  /** Message d'échec d'un envoi (server { message } ou générique), affiché tel quel. */
  readonly sendError = signal<string | null>(null);

  private routeSub?: Subscription;
  private pollSub?: Subscription;

  ngOnInit(): void {
    this.loadThreads();
    // paramMap (fil) + queryParamMap (compose) combinés : le fil l'emporte sur la composition.
    this.routeSub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(
      ([params, query]) => {
        const idStr = params.get('id');
        if (idStr) {
          const id = Number(idStr);
          if (this.currentThreadId() !== id) {
            this.openThread(id);
          }
          return;
        }
        // Pas de fil dans l'URL → on quitte le mode thread.
        this.leaveThread();
        const composeStr = query.get('compose');
        if (composeStr) {
          this.enterCompose(Number(composeStr), query.get('name'));
        } else {
          this.compose.set(null);
        }
      },
    );
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.stopPoll();
  }

  // ── Chargements ──

  loadThreads(): void {
    this.threadsLoading.set(true);
    this.threadsError.set(false);
    this.messaging.getThreads().subscribe({
      next: (list) => {
        this.threads.set(list);
        this.threadsLoading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (this.redirectIfUnauthorized(err)) return;
        this.threadsError.set(true);
        this.threadsLoading.set(false);
      },
    });
  }

  openRubrica(): void {
    this.rubricaOpen.set(true);
    if (this.contacts().length === 0) {
      this.loadContacts();
    }
  }

  closeRubrica(): void {
    this.rubricaOpen.set(false);
  }

  loadContacts(): void {
    this.contactsLoading.set(true);
    this.contactsError.set(false);
    this.messaging.getContacts().subscribe({
      next: (list) => {
        this.contacts.set(list);
        this.contactsLoading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (this.redirectIfUnauthorized(err)) return;
        this.contactsError.set(true);
        this.contactsLoading.set(false);
      },
    });
  }

  /** Choix d'un contact dans le répertoire → mode composition (aucun appel encore). */
  pickContact(contact: Contact): void {
    this.rubricaOpen.set(false);
    this.currentThreadId.set(null);
    this.thread.set(null);
    this.threadError.set(null);
    this.sendError.set(null);
    this.draft = '';
    this.stopPoll();
    this.compose.set({ recipientId: contact.id, displayName: contact.displayName, role: contact.role });
  }

  // ── Mode composition (depuis un lien externe : fiche adhérent/coach/chien, séance, réservation) ──

  /**
   * L'URL ne porte que le destinataire (`compose`) et son étiquette (`name`) : le rôle, lui, reste
   * inconnu ici — les liens externes visent aussi bien un moniteur qu'un membre. On ne le renseigne
   * donc pas (il ne participe pas à l'envoi : POST /messages n'a que { recipientId, content }).
   */
  private enterCompose(recipientId: number, name: string | null): void {
    this.sendError.set(null);
    this.draft = '';
    this.compose.set({
      recipientId,
      displayName: name && name.trim() ? name : 'Nouveau message',
    });
  }

  // ── Mode fil + polling ──

  private openThread(id: number): void {
    this.currentThreadId.set(id);
    this.compose.set(null);
    this.rubricaOpen.set(false);
    this.sendError.set(null);
    this.draft = '';
    this.thread.set(null);
    this.threadLoading.set(true);
    this.threadError.set(null);
    this.stopPoll();
    this.loadThread(id, true);
    // Polling ~10 s : recharge le fil (et re-marque lu). Arrêté à la sortie de la vue (ngOnDestroy).
    this.pollSub = interval(10_000).subscribe(() => this.loadThread(id, false));
  }

  private loadThread(id: number, initial: boolean): void {
    this.messaging.getThread(id).subscribe({
      next: (detail) => {
        // Un poll obsolète (l'utilisateur a déjà changé de fil) ne doit pas écraser l'affichage.
        if (this.currentThreadId() !== id) return;
        this.thread.set(detail);
        this.threadLoading.set(false);
        this.markReadLocally(id);
      },
      error: (err: HttpErrorResponse) => {
        if (!initial) {
          // Poll : une erreur transitoire (réseau/500) est ignorée, on garde le dernier état.
          // Mais un 403/404 durable (accès perdu / thread supprimé) doit stopper le polling.
          if (err.status === 403 || err.status === 404) {
            this.stopPoll();
          }
          return;
        }
        if (this.redirectIfUnauthorized(err)) return;
        this.stopPoll();
        this.threadLoading.set(false);
        if (err.status === 403) {
          this.threadError.set(this.serverMessage(err, "Vous n'avez pas accès à cette conversation."));
        } else if (err.status === 404) {
          this.threadError.set('Cette conversation n’existe plus.');
        } else {
          this.threadError.set('Impossible de charger la conversation. Veuillez réessayer.');
        }
      },
    });
  }

  /** Quitte le mode fil (sans effacer une éventuelle erreur si on reste sur la même route). */
  private leaveThread(): void {
    this.stopPoll();
    this.currentThreadId.set(null);
    this.thread.set(null);
    this.threadLoading.set(false);
    this.threadError.set(null);
  }

  private stopPoll(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = undefined;
  }

  /** Ouvrir un fil le marque lu côté serveur : on reflète l'azzeramento de hasNew dans la liste. */
  private markReadLocally(id: number): void {
    this.threads.update((list) =>
      list.map((t) => (t.id === id && t.hasNew ? { ...t, hasNew: false } : t)),
    );
  }

  // ── Envoi ──

  send(): void {
    const text = this.draft.trim();
    if (!text || this.sending()) return;
    if (this.mode() === 'compose') {
      this.sendFirst(text);
    } else if (this.mode() === 'thread') {
      this.sendInThread(text);
    }
  }

  private sendFirst(text: string): void {
    const target = this.compose();
    if (!target) return;
    this.sending.set(true);
    this.sendError.set(null);
    this.messaging.sendToRecipient(target.recipientId, text).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.draft = '';
        // Le thread existe désormais : on rafraîchit la liste et on navigue vers le fil.
        this.loadThreads();
        this.router.navigate([this.basePath, res.threadId]);
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        if (this.redirectIfUnauthorized(err)) return;
        // 403 (destinataire non autorisé) / 400 (contenu) : message serveur affiché tel quel.
        this.sendError.set(this.serverMessage(err, "L'envoi a échoué. Veuillez réessayer."));
      },
    });
  }

  private sendInThread(text: string): void {
    const id = this.currentThreadId();
    if (id === null) return;
    this.sending.set(true);
    this.sendError.set(null);
    this.messaging.postMessage(id, text).subscribe({
      next: (msg) => {
        this.sending.set(false);
        this.draft = '';
        // Ajout optimiste ; le polling réconcilie ensuite les messages de l'interlocuteur.
        this.thread.update((t) => (t ? { ...t, messages: [...t.messages, msg] } : t));
        this.loadThreads();
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        if (this.redirectIfUnauthorized(err)) return;
        this.sendError.set(this.serverMessage(err, "L'envoi a échoué. Veuillez réessayer."));
      },
    });
  }

  // ── Navigation liste ──

  openConversation(summary: ThreadSummary): void {
    this.router.navigate([this.basePath, summary.id]);
  }

  isActive(summary: ThreadSummary): boolean {
    return this.currentThreadId() === summary.id;
  }

  // ── Helpers d'affichage ──

  initials(name: string): string {
    return initialsOf(name);
  }

  when(iso: string): string {
    return formatConversationWhen(iso);
  }

  messageTime(iso: string): string {
    return formatMessageTime(iso);
  }

  roleLabel(role: MessagingRole): string {
    return roleLabelOf(role);
  }

  avatarClass(role: MessagingRole): string {
    return avatarClassOf(role);
  }

  /**
   * Teinte de la pastille en composition. Rôle inconnu (deep-link) → teinte neutre : un avatar qui
   * colore un rôle deviné dirait la même chose fausse que le libellé, dans un autre canal.
   */
  composeAvatarClass(role: MessagingRole | undefined): string {
    return role ? avatarClassOf(role) : 'neutral';
  }

  /** Message du serveur, repli local s'il se tait. La lecture du corps est déléguée à l'unique helper. */
  private serverMessage(err: HttpErrorResponse, fallback: string): string {
    return apiErrorMessage(err?.error) ?? fallback;
  }

  /** 401 (token absent/expiré) : on renvoie vers la connexion. Retourne true si redirigé. */
  private redirectIfUnauthorized(err: HttpErrorResponse): boolean {
    if (err.status === 401) {
      this.router.navigate(['/connexion'], { queryParams: { returnUrl: this.basePath } });
      return true;
    }
    return false;
  }
}
