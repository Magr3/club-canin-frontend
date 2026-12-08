# Club Canin — Frontend

Application Angular pour la gestion d'un club d'éducation canine, réalisée pendant ma formation CDA à Metz Numeric School.

L'API Spring Boot est dans un autre dépôt : [club-canin-backend](https://github.com/Magr3/club-canin-backend).

## Le projet

L'application a un site public (accueil, cours, catalogue des séances, contact) et un espace pour chaque rôle :

- adhérent : ses chiens, ses réservations, la messagerie ;
- coach : son planning et la fiche de chaque séance ;
- administrateur : gestion des adhérents, coachs, chiens, séances et réservations.

## Technologies

Angular 21, TypeScript, RxJS, SCSS. Tests avec Vitest.

## Lancer le projet

Il faut Node.js 20.19 ou plus, et le backend lancé (voir le README de club-canin-backend).

```bash
npm install
npm start
```

L'application tourne sur http://localhost:4200. Les comptes de démo sont dans le README du backend.

## Tests

```bash
npm test -- --watch=false
```
