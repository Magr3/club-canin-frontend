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
import { CoachLayout } from './pages/coach/coach-layout/coach-layout';
import { CoachDashboard } from './pages/coach/dashboard/dashboard';
import { CoachPlanning } from './pages/coach/planning/planning';
import { CoachSeance } from './pages/coach/seance/seance';
import { CoachProfil } from './pages/coach/profil/profil';
import { AdminLayout } from './pages/admin/admin-layout/admin-layout';
import { AdminDashboard } from './pages/admin/dashboard/dashboard';
import { AdminSeancesListe } from './pages/admin/seances/liste/liste';
import { AdminSeancesFormulaire } from './pages/admin/seances/formulaire/formulaire';
import { AdminAdherentsListe } from './pages/admin/adherents/liste/liste';
import { AdminAdherentsFiche } from './pages/admin/adherents/fiche/fiche';
import { AdminAdherentsFormulaire } from './pages/admin/adherents/formulaire/formulaire';
import { AdminCoachsListe } from './pages/admin/coachs/liste/liste';
import { AdminCoachsFiche } from './pages/admin/coachs/fiche/fiche';
import { AdminCoachsFormulaire } from './pages/admin/coachs/formulaire/formulaire';
import { AdminChiensListe } from './pages/admin/chiens/liste/liste';
import { AdminChiensFiche } from './pages/admin/chiens/fiche/fiche';
import { AdminReservationsListe } from './pages/admin/reservations/liste/liste';
import { AdminProfil } from './pages/admin/profil/profil';
import { authGuard } from './core/auth.guard';
import { roleGuard } from './core/role.guard';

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
  // Area socio: layout con sidebar + pagine figlie. authGuard (loggato) + roleGuard('USER').
  // Deve stare DOPO il blocco PublicLayout (anche lui con path '') e PRIMA di '**':
  // se un URL non corrisponde alle rotte pubbliche, il router prova qui.
  {
    path: '',
    component: UserLayout,
    canActivate: [authGuard, roleGuard('USER')],
    children: [
      // Pagina dopo il login.
      { path: 'dashboard', component: Dashboard },
      { path: 'mes-chiens', component: MesChiens },
      { path: 'ajout-chien', component: AjoutChien },
      // Catalogo dentro l'area socio (stesso componente di /catalogue), così il socio non esce dalla sua area.
      // Il path deve essere diverso da 'catalogue', altrimenti vincerebbe sempre la rotta pubblica.
      { path: 'cours-disponibles', component: Catalogue },
      // Prenotazione: dal catalogo con l'id della séance, poi /confirmation (i dati passano nello state del router).
      { path: 'reservation/:id', component: Reservation },
      { path: 'confirmation', component: Confirmation },
      { path: 'mes-reservations', component: MesReservations },
      // Messaggistica: lista e conversazione sono lo stesso componente su due rotte, così la lista a sinistra resta.
      // basePath serve perché lo stesso componente è usato anche in /coach e /admin.
      { path: 'messagerie', component: Messagerie, data: { basePath: '/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/messagerie' } },
      { path: 'profil', component: Profil },
    ],
  },
  // Area coach: authGuard + roleGuard('COACH'). Un socio viene rimandato a /dashboard, un anonimo a /connexion.
  {
    path: 'coach',
    component: CoachLayout,
    canActivate: [authGuard, roleGuard('COACH')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: CoachDashboard },
      { path: 'planning', component: CoachPlanning },
      // Scheda séance: partecipanti + validazione delle competenze.
      { path: 'seance/:id', component: CoachSeance },
      { path: 'messagerie', component: Messagerie, data: { basePath: '/coach/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/coach/messagerie' } },
      // Profilo del coach (sempre modificabile: un coach non viene sospeso).
      { path: 'profil', component: CoachProfil },
    ],
  },
  // Area admin: authGuard + roleGuard('ADMIN'). Un socio va a /dashboard, un coach a /coach/dashboard,
  // un anonimo a /connexion.
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard, roleGuard('ADMIN')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: AdminDashboard },
      // L'ordine conta: 'nouveau' e ':id/modifier' prima di ':id', altrimenti "nouveau" verrebbe letto come un id.
      { path: 'adherents', component: AdminAdherentsListe },
      { path: 'adherents/nouveau', component: AdminAdherentsFormulaire },
      { path: 'adherents/:id/modifier', component: AdminAdherentsFormulaire },
      { path: 'adherents/:id', component: AdminAdherentsFiche },
      // Cani: lista e scheda, solo lettura.
      { path: 'chiens', component: AdminChiensListe },
      { path: 'chiens/:id', component: AdminChiensFiche },
      // Stesso ordine degli adhérents: 'nouveau' e ':id/modifier' prima di ':id'.
      { path: 'coachs', component: AdminCoachsListe },
      { path: 'coachs/nouveau', component: AdminCoachsFormulaire },
      { path: 'coachs/:id/modifier', component: AdminCoachsFormulaire },
      { path: 'coachs/:id', component: AdminCoachsFiche },
      { path: 'seances', component: AdminSeancesListe },
      // 'nouvelle' prima di ':id/modifier'.
      { path: 'seances/nouvelle', component: AdminSeancesFormulaire },
      { path: 'seances/:id/modifier', component: AdminSeancesFormulaire },
      { path: 'reservations', component: AdminReservationsListe },
      // Stesso componente Messagerie del socio e del coach, con un altro basePath.
      { path: 'messagerie', component: Messagerie, data: { basePath: '/admin/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/admin/messagerie' } },
      { path: 'profil', component: AdminProfil },
    ],
  },
  { path: '**', component: Page404 },
];
