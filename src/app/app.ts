import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * Racine de l'application : le template est un seul `<router-outlet />`, et rien d'autre.
 *
 * **Aucune feuille de style propre.** Le `app.scss` du scaffolding portait 153 lignes de CSS de navbar
 * (`.navbar`, `.navbar-brand`, `.navbar-toggler`, `.container-fluid`…) **mortes par construction** : le
 * template ne contient aucun de ces éléments, et la *view encapsulation* d'Angular confine de toute
 * façon ces règles à ce composant — elles ne pouvaient donc atteindre ni la navigation de
 * `PublicLayout`, ni celle des espaces authentifiés. La charte globale vit dans `styles.scss`
 * (ticket 49, blocco C).
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('club-canin-frontend');
}
