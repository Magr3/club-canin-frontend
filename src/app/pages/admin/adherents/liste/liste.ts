import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AdminMemberItem, MemberService } from '../../../../core/member.service';
import { AdminDogItem, DogService } from '../../../../core/dog.service';
import {
  MEMBER_STATUS_CLASSES,
  MEMBER_STATUS_LABELS,
  memberInitials,
} from '../../../../core/member-format';

/** Filtro: tutti o uno dei tre stati. */
type StatusFilter = 'tous' | MemberStatus;

/**
 * Lista soci per l'admin (GET /member/list), con ricerca su nome/email e filtro per stato.
 * Il numero di cani si calcola da GET /dog/list.
 */
@Component({
  selector: 'app-admin-adherents-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminAdherentsListe {
  private readonly memberService = inject(MemberService);
  private readonly dogService = inject(DogService);

  readonly members = signal<AdminMemberItem[]>([]);
  readonly dogs = signal<AdminDogItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<StatusFilter>('tous');
  readonly search = signal('');

  /** Numero di cani per proprietario (owner.id → count). */
  readonly dogCounts = computed<Record<number, number>>(() =>
    this.dogs().reduce<Record<number, number>>((acc, d) => {
      acc[d.owner.id] = (acc[d.owner.id] ?? 0) + 1;
      return acc;
    }, {}),
  );

  /** Soci filtrati per stato e ricerca. */
  readonly filtered = computed<AdminMemberItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.members().filter((m) => {
      if (f !== 'tous' && m.memberStatus !== f) return false;
      if (q) {
        const haystack = `${m.firstName} ${m.lastName} ${m.email}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  readonly hasMembers = computed(() => this.filtered().length > 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    // TODO: scarico tutti i cani solo per contarli; meglio un dogCount nel DTO o /dog/list?ownerId=.
    forkJoin({
      members: this.memberService.getAdminList(),
      dogs: this.dogService.getAdminList(),
    }).subscribe({
      next: ({ members, dogs }) => {
        this.members.set(members);
        this.dogs.set(dogs);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: StatusFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  // ── Helper ──

  initials(member: AdminMemberItem): string {
    return memberInitials(member.firstName, member.lastName);
  }

  /** Colore dell'avatar, a rotazione su 5 colori. */
  avatarClass(index: number): string {
    return `ua-${(index % 5) + 1}`;
  }

  dogCount(member: AdminMemberItem): number {
    return this.dogCounts()[member.id] ?? 0;
  }

  chiensLabel(member: AdminMemberItem): string {
    const n = this.dogCount(member);
    return n > 1 ? `${n} chiens` : `${n} chien`;
  }

  statusLabel(member: AdminMemberItem): string {
    return MEMBER_STATUS_LABELS[member.memberStatus];
  }

  statusClass(member: AdminMemberItem): string {
    return MEMBER_STATUS_CLASSES[member.memberStatus];
  }

  /** "2026-01-15" → "15/01/2026" */
  inscription(member: AdminMemberItem): string {
    return new Date(`${member.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR');
  }
}
