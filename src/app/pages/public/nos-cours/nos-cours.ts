import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CourseTypeService } from '../../../core/course-type.service';
import { ageLabel, courseTypeImage } from '../../../core/course-format';

type Faq = { q: string; a: string };

/**
 * Les questions fréquentes, **réduites à ce que l'application fait vraiment**.
 *
 * Trois réponses ont été retirées ou corrigées parce qu'elles décrivaient des règles absentes du
 * domaine :
 * - «L'annulation est gratuite jusqu'à 48h avant le cours. Au-delà, le cours est comptabilisé.» —
 *   `BookingPolicy` ne connaît **aucun seuil** et `ReservationService.cancel()` ne regarde pas la date :
 *   une annulation est possible à tout moment, sans décompte. La règle annoncée n'existe nulle part ;
 *   c'est la réponse qui est corrigée, pas le code — inventer un délai de 48h dans le métier pour
 *   justifier un texte de vitrine serait le raisonnement à l'envers.
 * - «Un certificat vétérinaire sera demandé lors de l'inscription.» — rien dans l'inscription ni dans la
 *   fiche chien ne demande ni ne stocke de certificat. Réponse **supprimée**.
 * - «le cours est annulé et reporté sans frais» — le **report** n'est pas modélisé : une séance passe à
 *   `CANCELLED` (aucun mécanisme de report, aucune notion de frais dans le modèle). Réponse ramenée à ce
 *   que le catalogue et l'espace membre montrent réellement.
 */
const FAQS: Faq[] = [
  {
    q: 'Puis-je venir avec plusieurs chiens ?',
    a: 'Oui. Chaque chien a sa propre fiche dans votre espace, et chaque réservation porte sur un chien précis — vous réservez donc une place par chien, séance par séance.',
  },
  {
    q: "Que faire si je dois annuler une séance ?",
    a: "L'annulation se fait depuis « Mes réservations », dans votre espace. Il n'y a ni délai ni frais : la place se libère aussitôt pour un autre adhérent, et votre réservation reste visible en « Annulée » dans votre historique.",
  },
  {
    q: 'Que se passe-t-il si une séance est annulée par le club ?',
    a: 'La séance passe en « Annulée » : elle apparaît comme telle dans le catalogue et dans votre espace, et les réservations qui la concernaient sont annulées avec elle.',
  },
  {
    q: 'Comment savoir quelle séance choisir ?',
    a: "Le quiz de la page d'accueil vous oriente vers le bon type de cours en deux questions. Le catalogue indique ensuite, pour chaque séance, la date, le moniteur et les places restantes.",
  },
];

/**
 * « Nos cours » : l'**index des types de cours** (`CourseType`), lu depuis le référentiel public.
 *
 * <b>Ce que la page dit et ce qu'elle ne dit pas.</b> Elle affichait cinq cartes écrites en dur —
 * durées («45 min»), capacités («6 chiots max»), horaires («Samedi 10h00 — 10h45») — rendues avec la
 * même typographie que les données réelles du catalogue. Aucune ne venait du backend, et aucune ne
 * pouvait en venir : la **durée** et la **capacité** sont des attributs de la **séance**
 * (`startTime`/`endTime`, `maxParticipants`), pas du type. Deux séances du même type peuvent avoir des
 * horaires et un nombre de places différents ; en faire une propriété du type — même calculée en
 * moyenne sur les séances existantes — serait inventer de façon plus sophistiquée.
 *
 * D'où le partage : cette page présente les **types** (nom, description, tranche d'âge, image — tout ce
 * que le référentiel expose), le **catalogue** présente les **séances** datées. Chacun dit ce qu'il
 * sait, et chaque carte renvoie au catalogue pour le concret.
 */
@Component({
  selector: 'app-nos-cours',
  imports: [RouterLink],
  templateUrl: './nos-cours.html',
  styleUrl: './nos-cours.scss',
})
export class NosCours {
  private readonly courseTypeService = inject(CourseTypeService);

  readonly courseTypes = signal<CourseType[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly faqs = FAQS;

  openFaqIndex = signal<number | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.courseTypeService.getTypes().subscribe({
      next: (types) => {
        this.courseTypes.set(types);
        this.loading.set(false);
      },
      // Une erreur avalée laisserait une page vide qui se lit comme « le club ne propose aucun cours » :
      // c'est le défaut A1bis du bloc A (le catalogue des compétences muet), sur la vitrine.
      error: () => {
        this.loading.set(false);
        this.error.set('Impossible de charger les cours pour le moment.');
      },
    });
  }

  /** Tranche d'âge du type, EN MOIS — même formateur que l'accueil et l'admin (`ageLabel`). */
  ageRange(type: CourseType): string {
    return ageLabel(type.ageMin, type.ageMax);
  }

  image(type: CourseType): string {
    return courseTypeImage(type);
  }

  toggleFaq(index: number) {
    this.openFaqIndex.update((current) => (current === index ? null : index));
  }

  isOpen(index: number): boolean {
    return this.openFaqIndex() === index;
  }
}
