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
  // Area proprietario: guscio con sidebar (UserLayout) + pagine figlie. authGuard («loggato») +
  // roleGuard('USER'): un COACH qui è respinto verso /coach/dashboard (simmetrico a /coach/*), un
  // admin passa (non ha area dedicata). Fine del «coach sulla dashboard membre con 403 ovunque».
  // Deve restare DOPO il blocco PublicLayout (anch'esso path:'') e PRIMA di '**': se un URL come
  // /mes-chiens non matcha tra i figli del PublicLayout, il router fa backtracking e lo risolve qui.
  {
    path: '',
    component: UserLayout,
    canActivate: [authGuard, roleGuard('USER')],
    children: [
      // Destination post-connexion de l'espace réservé (07b).
      { path: 'dashboard', component: Dashboard },
      { path: 'mes-chiens', component: MesChiens },
      { path: 'ajout-chien', component: AjoutChien },
      // Catalogue DENTRO il guscio membre (51). Stesso componente della rotta pubblica /catalogue, montato
      // una seconda volta — come Messagerie sotto le tre aree. La voce «Cours disponibles» della sidebar
      // puntava a /catalogue, che è figlia di PublicLayout: il socio ne USCIVA (sidebar via, nav pubblica
      // con «Se connecter / S'inscrire» mentre è connesso), al primo passo del percorso di prenotazione.
      // Il path deve essere DIVERSO: per il vincolo qui sopra il blocco PublicLayout matcha per primo, e
      // un 'catalogue' duplicato qui sotto sarebbe codice morto. Non '/cours', che si confonde con
      // /nos-cours — la vetrina dei TIPI di corso, non il calendario delle séance.
      { path: 'cours-disponibles', component: Catalogue },
      // Flusso prenotazione: arrivo dal catalogo con l'id séance (04b → /reservation/:id),
      // conferma → /confirmation (recap passato via router state).
      { path: 'reservation/:id', component: Reservation },
      { path: 'confirmation', component: Confirmation },
      // Liste des réservations du propriétaire, avec annulation (06b).
      { path: 'mes-reservations', component: MesReservations },
      // Messagerie à répertoire (08b) : liste des conversations et fil (même composant, deux routes,
      // pour que le panneau gauche persiste au passage à un fil). `basePath` : base des navigations
      // internes du composant (réutilisé sous /coach avec une base différente, ticket 21c).
      { path: 'messagerie', component: Messagerie, data: { basePath: '/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/messagerie' } },
      // Profilo del membre (13b) : lettura + modifica dei propri dati, con stato di sospensione.
      { path: 'profil', component: Profil },
    ],
  },
  // Area coach: guscio con sidebar (CoachLayout) + pagine figlie. Doppio guard: authGuard («loggato»)
  // e roleGuard('COACH') («quale ruolo»). Un membre qui è respinto verso /dashboard, un anonimo verso
  // /connexion. Le pagine planning/séance (21b) e messagerie/profil (21c) si agganciano qui.
  {
    path: 'coach',
    component: CoachLayout,
    canActivate: [authGuard, roleGuard('COACH')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: CoachDashboard },
      // Planning del coach (21b) : elenco delle proprie séance da GET /course/mine.
      { path: 'planning', component: CoachPlanning },
      // Scheda séance (21b) : partecipanti + validazione di competenza (POST /acquired-skill).
      { path: 'seance/:id', component: CoachSeance },
      // Messagerie del coach (21c) : riuso del componente del membre, montato con base /coach/messagerie
      // (le stesse due rotte lista + fil). Chiude il seam del link «Message» della scheda séance (21b).
      { path: 'messagerie', component: Messagerie, data: { basePath: '/coach/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/coach/messagerie' } },
      // Profilo del coach (21c) : lettura + modifica su GET/PUT /profile/me, sempre editabile
      // (nessun banner di sola-lettura : il coach non ha un caso «SUSPENDED»).
      { path: 'profil', component: CoachProfil },
    ],
  },
  // Area admin: guscio con sidebar (AdminLayout) + router-outlet. Doppio guard: authGuard («loggato») e
  // roleGuard('ADMIN') («quale ruolo»). Un membre qui è respinto verso /dashboard, un coach verso
  // /coach/dashboard, un anonimo verso /connexion. Da 37a l'admin non è più superuser: il suo unico
  // ingresso è /admin/*, e un suo tentativo su /dashboard o /coach/* lo riporta a /admin/dashboard.
  // Le pagine 37b–37k sono agganciate come figlie qui sotto (dashboard, adhérents, coachs, séances,
  // réservations, chiens, messagerie, profil).
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard, roleGuard('ADMIN')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: AdminDashboard },
      // Adhérents : liste (maq 02), fiche detail (maq 08), formulaire création/modification (maq 03, 37d).
      // Ordre impératif : `nouveau` et `:id/modifier` (littéraux/plus spécifiques) AVANT `:id`, sinon
      // «nouveau» matcherait le paramètre `:id` (la fiche s'ouvrirait pour un id « nouveau »).
      { path: 'adherents', component: AdminAdherentsListe },
      { path: 'adherents/nouveau', component: AdminAdherentsFormulaire },
      { path: 'adherents/:id/modifier', component: AdminAdherentsFormulaire },
      { path: 'adherents/:id', component: AdminAdherentsFiche },
      // Chiens : liste (maq 11) et fiche detail (maq 11b), en lecture seule (37j). Alimentées par la
      // superficie cani admin du ticket 33 (GET /dog/list, GET /dog/detail/{id}). Le lien propriétaire
      // pointe vers la fiche adhérent (/admin/adherents/:id, 37c).
      { path: 'chiens', component: AdminChiensListe },
      { path: 'chiens/:id', component: AdminChiensFiche },
      // Coachs : liste (maq 06), fiche detail + planning (maq 06b), formulaire création/modification (37e).
      // Même ordre impératif : `nouveau` et `:id/modifier` (littéraux) AVANT `:id`, sinon « nouveau »
      // matcherait le paramètre `:id`.
      { path: 'coachs', component: AdminCoachsListe },
      { path: 'coachs/nouveau', component: AdminCoachsFormulaire },
      { path: 'coachs/:id/modifier', component: AdminCoachsFormulaire },
      { path: 'coachs/:id', component: AdminCoachsFiche },
      // Lista séance con storico + card «Types de cours» (37f). Le rotte del form (37g) e il flusso
      // d'annullamento (37h) si agganciano da qui via /admin/seances/nouvelle e /:id/modifier.
      { path: 'seances', component: AdminSeancesListe },
      // Formulaire de planification (37g) : création et modification d'une séance (maquette 05).
      // `nouvelle` avant `:id/modifier` (sinon «nouvelle» matcherait le paramètre `:id`).
      { path: 'seances/nouvelle', component: AdminSeancesFormulaire },
      { path: 'seances/:id/modifier', component: AdminSeancesFormulaire },
      // Liste des réservations (37i, maq 07) : tableau alimenté par GET /reservation/list (`@IsAdmin`, 35).
      // Le lien « Voir » d'une ligne pointe vers la fiche adhérent du propriétaire (/admin/adherents/:id, 37c).
      { path: 'reservations', component: AdminReservationsListe },
      // Messagerie de l'admin (37k) : réutilisation directe du composant Messagerie (comme coach 21c),
      // monté avec `basePath = '/admin/messagerie'` — les mêmes deux routes (liste + fil) pour que le
      // panneau gauche persiste. La matrice de contacts est gérée côté serveur (MessagePolicy).
      { path: 'messagerie', component: Messagerie, data: { basePath: '/admin/messagerie' } },
      { path: 'messagerie/:id', component: Messagerie, data: { basePath: '/admin/messagerie' } },
      // Profil de l'admin (37k) : lecture + modification sur GET/PUT /profile/me (17), changement de mot
      // de passe (14) ; danger-zone RGPD dont la suppression est désactivée pour l'admin responsable.
      { path: 'profil', component: AdminProfil },
    ],
  },
  { path: '**', component: Page404 },
];
