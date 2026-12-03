import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CourseTypeService } from '../../../core/course-type.service';
import { ageLabel, courseTypeImage } from '../../../core/course-format';

type Faq = { q: string; a: string };

/** FAQ: solo quello che l'applicazione fa davvero (per esempio niente limite di 48h per annullare). */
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
 * Pagina "Nos cours": i tipi di corso da GET /course-type/list.
 * Orari, durata e posti non ci sono perché dipendono dalla singola séance (sono nel catalogo).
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
      // Se fallisce mostro un errore, non una pagina vuota.
      error: () => {
        this.loading.set(false);
        this.error.set('Impossible de charger les cours pour le moment.');
      },
    });
  }

  /** Fascia d'età in mesi (ageLabel). */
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
