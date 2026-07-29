import { Routes } from '@angular/router';
import { PublicLayout } from './pages/public/public-layout/public-layout';
import { Homepage } from './pages/public/homepage/homepage';
import { NosCours } from './pages/public/nos-cours/nos-cours';
import { Catalogue } from './pages/public/catalogue/catalogue';
import { Contact } from './pages/public/contact/contact';
import { Connexion } from './pages/auth/connexion/connexion';
import { Inscription } from './pages/auth/inscription/inscription';
import { Page404 } from './pages/page404/page404';
import { UserLayout } from './pages/user/user-layout/user-layout';
import { Dashboard } from './pages/user/dashboard/dashboard';
import { MesChiens } from './pages/user/mes-chiens/mes-chiens';
import { AjoutChien } from './pages/user/ajout-chien/ajout-chien';
import { Reservation } from './pages/user/reservation/reservation';
import { Confirmation } from './pages/user/confirmation/confirmation';
import { MesReservations } from './pages/user/mes-reservations/mes-reservations';
import { Messagerie } from './pages/user/messagerie/messagerie';
import { Profil } from './pages/user/profil/profil';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Homepage, pathMatch: 'full' },
      { path: 'nos-cours', component: NosCours },
      { path: 'catalogue', component: Catalogue },
      { path: 'contact', component: Contact },
    ],
  },
  { path: 'connexion', component: Connexion },
  { path: 'inscription', component: Inscription },
  // Area proprietario: guscio con sidebar (UserLayout) + pagine figlie protette da authGuard.
  // Deve restare DOPO il blocco PublicLayout (anch'esso path:'') e PRIMA di '**': se un URL come
  // /mes-chiens non matcha tra i figli del PublicLayout, il router fa backtracking e lo risolve qui.
  {
    path: '',
    component: UserLayout,
    canActivate: [authGuard],
    children: [
      // Destination post-connexion de l'espace réservé (07b).
      { path: 'dashboard', component: Dashboard },
      { path: 'mes-chiens', component: MesChiens },
      { path: 'ajout-chien', component: AjoutChien },
      // Flusso prenotazione: arrivo dal catalogo con l'id séance (04b → /reservation/:id),
      // conferma → /confirmation (recap passato via router state).
      { path: 'reservation/:id', component: Reservation },
      { path: 'confirmation', component: Confirmation },
      // Liste des réservations du propriétaire, avec annulation (06b).
      { path: 'mes-reservations', component: MesReservations },
      // Messagerie à répertoire (08b) : liste des conversations et fil (même composant, deux routes,
      // pour que le panneau gauche persiste au passage à un fil).
      { path: 'messagerie', component: Messagerie },
      { path: 'messagerie/:id', component: Messagerie },
      // Profilo del membre (13b) : lettura + modifica dei propri dati, con stato di sospensione.
      { path: 'profil', component: Profil },
    ],
  },
  { path: '**', component: Page404 },
];
