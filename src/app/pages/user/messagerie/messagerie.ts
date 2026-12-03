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
 * Destinatario di un nuovo messaggio (la conversazione la crea il primo invio).
 * role c'è solo se viene dalla rubrica; da un link ?compose= non si conosce e non lo invento.
 */
type ComposeTarget = { recipientId: number; displayName: string; role?: MessagingRole };

/**
 * Messaggistica: lista delle conversazioni a sinistra, conversazione a destra.
 * Stesso componente su due rotte (messagerie e messagerie/:id), così la lista resta.
 * A destra tre modi: vuoto, conversazione o nuovo messaggio.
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
   * Base delle rotte (/messagerie, /coach/messagerie o /admin/messagerie), presa dai data della rotta.
   * Senza, un coach verrebbe mandato nell'area socio e roleGuard lo bloccherebbe.
   */
  private readonly basePath: string = this.route.snapshot.data['basePath'] ?? '/messagerie';

  // ── Lista conversazioni ──
  readonly threads = signal<ThreadSummary[]>([]);
  readonly threadsLoading = signal(true);
  readonly threadsError = signal(false);
  readonly hasThreads = computed(() => this.threads().length > 0);

  // ── Rubrica ──
  readonly rubricaOpen = signal(false);
  readonly contacts = signal<Contact[]>([]);
  readonly contactsLoading = signal(false);
  readonly contactsError = signal(false);

  // ── Pannello destro ──
  readonly currentThreadId = signal<number | null>(null);
  readonly thread = signal<ThreadDetail | null>(null);
  readonly threadLoading = signal(false);
  /** Errore della conversazione (403/404). */
  readonly threadError = signal<string | null>(null);
  readonly compose = signal<ComposeTarget | null>(null);

  readonly mode = computed<'thread' | 'compose' | 'empty'>(() => {
    if (this.currentThreadId() !== null) return 'thread';
    if (this.compose() !== null) return 'compose';
    return 'empty';
  });

  /** Il campo di testo si vede in modalità nuovo messaggio e su una conversazione caricata. */
  readonly showInput = computed(
    () =>
      this.mode() === 'compose' ||
      (this.mode() === 'thread' && this.thread() !== null && this.threadError() === null),
  );

  // ── Invio ──
  draft = '';
  readonly sending = signal(false);
  /** Errore dell'invio. */
  readonly sendError = signal<string | null>(null);

  private routeSub?: Subscription;
  private pollSub?: Subscription;

  ngOnInit(): void {
    this.loadThreads();
    // Guardo insieme paramMap (conversazione) e queryParamMap (compose): vince la conversazione.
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
        // Nessuna conversazione nell'URL.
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

  // ── Caricamenti ──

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

  /** Scelta di un contatto: modalità nuovo messaggio (nessuna chiamata per ora). */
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

  // ── Nuovo messaggio da un link esterno ──

  /**
   * Dall'URL ho solo destinatario (compose) e nome (name), non il ruolo: non lo invento.
   * POST /messages vuole solo recipientId e content.
   */
  private enterCompose(recipientId: number, name: string | null): void {
    this.sendError.set(null);
    this.draft = '';
    this.compose.set({
      recipientId,
      displayName: name && name.trim() ? name : 'Nouveau message',
    });
  }

  // ── Conversazione + polling ──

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
    // Polling ogni 10 s (fermato in ngOnDestroy).
    this.pollSub = interval(10_000).subscribe(() => this.loadThread(id, false));
  }

  private loadThread(id: number, initial: boolean): void {
    this.messaging.getThread(id).subscribe({
      next: (detail) => {
        // Se nel frattempo l'utente ha cambiato conversazione ignoro la risposta.
        if (this.currentThreadId() !== id) return;
        this.thread.set(detail);
        this.threadLoading.set(false);
        this.markReadLocally(id);
      },
      error: (err: HttpErrorResponse) => {
        if (!initial) {
          // Durante il polling ignoro gli errori temporanei (rete/500), ma con 403/404 fermo il polling.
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

  /** Aprire una conversazione la segna come letta: aggiorno hasNew anche nella lista. */
  private markReadLocally(id: number): void {
    this.threads.update((list) =>
      list.map((t) => (t.id === id && t.hasNew ? { ...t, hasNew: false } : t)),
    );
  }

  // ── Invio ──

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
        // La conversazione ora esiste: ricarico la lista e la apro.
        this.loadThreads();
        this.router.navigate([this.basePath, res.threadId]);
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        if (this.redirectIfUnauthorized(err)) return;
        // 403 (destinatario non permesso) / 400: mostro il messaggio del server.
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
        // Aggiungo subito il messaggio; il polling aggiorna il resto.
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

  // ── Navigazione ──

  openConversation(summary: ThreadSummary): void {
    this.router.navigate([this.basePath, summary.id]);
  }

  isActive(summary: ThreadSummary): boolean {
    return this.currentThreadId() === summary.id;
  }

  // ── Helper ──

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

  /** Colore dell'avatar in modalità nuovo messaggio: neutro se il ruolo non è noto. */
  composeAvatarClass(role: MessagingRole | undefined): string {
    return role ? avatarClassOf(role) : 'neutral';
  }

  /** Messaggio del server, o il testo di default. */
  private serverMessage(err: HttpErrorResponse, fallback: string): string {
    return apiErrorMessage(err?.error) ?? fallback;
  }

  /** 401: rimando al login. Restituisce true se ha fatto il redirect. */
  private redirectIfUnauthorized(err: HttpErrorResponse): boolean {
    if (err.status === 401) {
      this.router.navigate(['/connexion'], { queryParams: { returnUrl: this.basePath } });
      return true;
    }
    return false;
  }
}
