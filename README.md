# Club Canin — Frontend

Application Angular d'un club d'éducation canine : site public, espace adhérent, espace coach et
espace administrateur.

L'API Spring Boot est dans un dépôt séparé : `club-canin-backend`.

## Présentation

Projet réalisé pendant la formation CDA (Concepteur Développeur d'Applications).
L'application est en français et se compose de quatre parties :

- **Site public** : accueil, présentation des cours, catalogue des séances, contact.
- **Espace adhérent** : ses chiens, réservation d'une séance, ses réservations, messagerie, profil.
- **Espace coach** : tableau de bord, planning, fiche séance avec validation des compétences,
  messagerie, profil.
- **Espace administrateur** : tableau de bord, gestion des adhérents, coachs, chiens, séances et
  réservations.

## Fonctionnalités

- Connexion avec JWT : le token est ajouté aux requêtes par un intercepteur HTTP.
- Redirection selon le rôle après la connexion, routes protégées par `authGuard` et `roleGuard`.
- Catalogue public des séances, réservation en deux étapes (choix du chien, confirmation, export `.ics`).
- Annulation d'une réservation, avec confirmation.
- Messagerie avec rafraîchissement automatique (polling toutes les 10 secondes).
- Pages d'administration : listes avec recherche et filtres, fiches détaillées, formulaires de
  création et de modification, suspension d'un adhérent, annulation d'une séance, export CSV.
- Les messages d'erreur du backend sont affichés tels quels (l'API renvoie `{ message }` en français).

## Stack

- Angular 21 (composants standalone, signals, formulaires réactifs)
- TypeScript 5.9, RxJS 7
- SCSS
- Tests : Vitest (via `ng test`) avec `HttpTestingController`

## Architecture

```
src/app/
├── app.routes.ts   toutes les routes : public, /…(adhérent), /coach/…, /admin/…
├── core/           services HTTP (un par ressource), guards, intercepteur, fonctions de formatage
├── models/         types TypeScript des réponses de l'API
└── pages/
    ├── public/     layout public + accueil, nos cours, catalogue, contact
    ├── auth/       connexion, inscription
    ├── user/       espace adhérent (layout avec barre latérale + pages)
    ├── coach/      espace coach
    └── admin/      espace administrateur
```

- Chaque espace a son **layout** (barre latérale + `router-outlet`) et ses pages enfants.
- Les pages n'appellent jamais `HttpClient` directement : elles passent par les services de `core/`.
- `authGuard` vérifie que l'utilisateur est connecté, `roleGuard('ADMIN' | 'COACH' | 'USER')` vérifie
  son rôle. Le rôle est lu depuis `GET /profile/me`. Les vraies vérifications restent côté backend.
- L'adresse de l'API est dans `src/environments/environment.ts` (`http://localhost:8080`).

## Lancer le projet

Prérequis : Node.js 20.19+ ou 22, et le backend lancé (voir le README de `club-canin-backend` :
la base PostgreSQL démarre avec Docker Compose, puis l'API avec Maven).

```bash
npm install
npm start
```

L'application est sur `http://localhost:4200`. Le backend n'accepte que cette origine (CORS).

Comptes de démo (mot de passe `password123`) : `admin@club.fr` (administrateur),
`sophie.martin@club.fr` (coach), `mario@test.it` (adhérent).

Pour un build de production :

```bash
npm run build
```

Avant un déploiement, mettre l'adresse réelle de l'API dans `src/environments/environment.prod.ts`.

## Lancer les tests

```bash
npm test -- --watch=false
```

Les tests utilisent Vitest. Les appels HTTP sont simulés avec `HttpTestingController` : les tests
vérifient l'URL et le corps de chaque requête, puis l'affichage selon la réponse.

## Principaux endpoints utilisés

| Méthode | Endpoint | Utilisé par |
|---|---|---|
| POST | `/api/auth/login`, `/api/auth/register` | connexion, inscription |
| GET | `/profile/me` | rôle et nom de l'utilisateur, pages profil |
| GET | `/course/catalogue`, `/course-type/list` | catalogue, accueil, nos cours |
| GET / POST | `/dog` | mes chiens, ajout d'un chien |
| GET / POST | `/reservation`, `/reservation/upcoming` | réservation, tableau de bord adhérent |
| POST | `/reservation/{courseId}/{dogId}/cancel` | mes réservations |
| GET | `/course/mine`, `/course/{id}/participants` | planning et fiche séance du coach |
| POST | `/acquired-skill` | validation d'une compétence |
| GET / POST | `/contacts`, `/thread`, `/messages` | messagerie |
| GET / POST / PUT / DELETE | `/member`, `/coach`, `/course`, `/dog/list`, `/reservation/list` | administration |
| GET | `/admin/stats` | tableau de bord administrateur |

La liste complète des chemins appelés est dans les services de `src/app/core/`.
