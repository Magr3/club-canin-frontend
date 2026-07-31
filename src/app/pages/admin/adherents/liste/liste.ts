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

/** Filtre de la barre : «Tous» ou l'un des trois états réels (jamais «En attente», ticket 37c). */
type StatusFilter = 'tous' | MemberStatus;

/**
 * Liste des adhérents pour l'admin (maquette 02_adherents_liste), en lecture seule (37c). Rend les membres
 * de GET /member/list, avec le statut réel (`MemberStatus`, pas les libellés de la maquette) et le comptage
 * chiens dérivé client-side de la superficie cani admin (GET /dog/list, ticket 33) — le contrat de
 * /member/list ne garantit pas ce nombre. Search sur nom/email et filtre par statut réel.
 *
 * «Ajouter» et «Modifier» ouvrent le formulaire 37d (`/admin/adherents/nouveau`, `/:id/modifier`) ; la
 * suspension/ban et la suppression, qui ont des conséquences, se font depuis la fiche (37d), pas d'ici.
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

  /** Nombre de chiens par propriétaire (owner.id → count), dérivé de GET /dog/list (ticket 33). */
  readonly dogCounts = computed<Record<number, number>>(() =>
    this.dogs().reduce<Record<number, number>>((acc, d) => {
      acc[d.owner.id] = (acc[d.owner.id] ?? 0) + 1;
      return acc;
    }, {}),
  );

  /** Membres filtrés par le pill de statut et par la recherche (nom + email). */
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
    // ⚠️ DÉFAUT DÉCLARÉ (précédent ticket 10 : « un comptage ne justifie pas le téléchargement d'une
    // collection »). On télécharge tout /dog/list pour n'en tirer qu'un nombre par socio. Non bloquant
    // (pas de meilleur endpoint aujourd'hui), mais à corriger : un `dogCount` dans AdminMemberItem, ou
    // `/dog/list?ownerId=`. À déclarer au §7 à la clôture.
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

  // ── Helpers d'affichage ──

  initials(member: AdminMemberItem): string {
    return memberInitials(member.firstName, member.lastName);
  }

  /** Variante couleur de l'avatar, cyclée sur 5 teintes comme la maquette (ua-1…ua-5). */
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

  /** "2026-01-15" → "15/01/2026" (format de la colonne Inscription de la maquette). */
  inscription(member: AdminMemberItem): string {
    return new Date(`${member.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR');
  }
}
