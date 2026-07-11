import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type Course = {
  badge: string;
  badgeBg: string;
  badgeColor: string;
  title: string;
  description: string;
  age: string;
  duration: string;
  group: string;
  schedule: string;
  image: string;
  imageAlt: string;
};

type Faq = { q: string; a: string };

const COURSES: Course[] = [
  {
    badge: 'École du chiot',
    badgeBg: '#E1F5EE',
    badgeColor: '#5A8F4E',
    title: 'Les premiers pas vers le monde',
    description: "Votre chiot découvre le monde ? Ces séances l'aident à se sociabiliser, comprendre les bases et prendre confiance — le tout par le jeu.",
    age: 'Moins de 5 mois',
    duration: '45 min',
    group: '6 chiots max',
    schedule: 'Samedi 10h00 — 10h45 / Dimanche 14h00 — 14h45',
    image: 'dogs/murilo-viviani-FcegfS05w2c-unsplash.webp',
    imageAlt: 'École du chiot',
  },
  {
    badge: 'Éducation',
    badgeBg: '#FAEEDA',
    badgeColor: '#9A6B0F',
    title: 'Rappel, marche, obéissance',
    description: 'Des cours structurés par niveau pour travailler les fondamentaux : rappel, marche en laisse, positions, gestion des distractions.',
    age: '6 mois — 2+ ans',
    duration: '1h',
    group: '10 chiens max',
    schedule: 'Mercredi 18h / Samedi 11h / Dimanche 10h',
    image: 'dogs/ravi-sharma-SfqMhGVls7w-unsplash.webp',
    imageAlt: 'Éducation canine',
  },
  {
    badge: 'Sociabilisation',
    badgeBg: '#FAECE7',
    badgeColor: '#993C1D',
    title: 'Apprendre à vivre ensemble',
    description: 'Rencontres encadrées entre chiens de tous âges. Votre chien apprend à communiquer, jouer et respecter les codes sociaux.',
    age: 'Tous âges',
    duration: '45 min',
    group: '8 chiens max',
    schedule: 'Samedi 14h00 — 14h45',
    image: 'dogs/sherise-van-dyk-q827dt4Dl40-unsplash.webp',
    imageAlt: 'Sociabilisation',
  },
  {
    badge: 'Agility',
    badgeBg: '#EEEDFE',
    badgeColor: '#534AB7',
    title: 'Se dépenser, se dépasser',
    description: "Parcours d'obstacles, tunnels, sauts, slaloms. Un sport complet qui renforce la complicité maître-chien.",
    age: 'Tous âges (bases requises)',
    duration: '1h',
    group: '8 chiens max',
    schedule: 'Dimanche 11h00 — 12h00',
    image: 'dogs/andrew-leu-arvFL4drLKQ-unsplash.webp',
    imageAlt: 'Agility',
  },
  {
    badge: 'Dressage',
    badgeBg: '#E6F1FB',
    badgeColor: '#378ADD',
    title: 'Obéissance avancée',
    description: 'Travail à distance, positions complexes, situations réelles. Pour les binômes ayant déjà les bases solides.',
    age: 'Tous âges (niveau confirmé)',
    duration: '1h',
    group: '6 chiens max',
    schedule: 'Mercredi 18h30 — 19h30',
    image: 'dogs/hiro-takashima-hqNwdT845cM-unsplash.webp',
    imageAlt: 'Dressage',
  },
];

const FAQS: Faq[] = [
  {
    q: 'Mon chien doit-il être vacciné pour participer ?',
    a: "Oui, tous les chiens doivent être à jour de leurs vaccinations (DHPP minimum). Un certificat vétérinaire sera demandé lors de l'inscription.",
  },
  {
    q: 'Puis-je venir avec plusieurs chiens ?',
    a: 'Oui ! Chaque chien doit avoir sa propre fiche. Nous recommandons de les inscrire à des créneaux séparés pour un meilleur suivi.',
  },
  {
    q: "Que faire si je dois annuler un cours ?",
    a: "L'annulation est gratuite jusqu'à 48h avant le cours. Au-delà, le cours est comptabilisé. Les annulations se font directement depuis votre espace.",
  },
  {
    q: 'Les cours ont-ils lieu par mauvais temps ?',
    a: 'Nos terrains sont praticables par tous les temps. En cas de conditions extrêmes (tempête, canicule), le cours est annulé et reporté sans frais.',
  },
  {
    q: 'Comment savoir quel cours choisir ?',
    a: "Notre quiz en page d'accueil vous guide ! Sinon, contactez-nous et nous vous orienterons en fonction de l'âge et du caractère de votre chien.",
  },
];

@Component({
  selector: 'app-nos-cours',
  imports: [RouterLink],
  templateUrl: './nos-cours.html',
  styleUrl: './nos-cours.scss',
})
export class NosCours {
  readonly courses = COURSES;
  readonly faqs = FAQS;

  openFaqIndex = signal<number | null>(null);

  toggleFaq(index: number) {
    this.openFaqIndex.update((current) => (current === index ? null : index));
  }

  isOpen(index: number): boolean {
    return this.openFaqIndex() === index;
  }
}
