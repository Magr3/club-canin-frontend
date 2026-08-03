import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Page 404 (route joker). Elle rendait le template d'échafaudage d'Angular — « page404 works! » — jamais
 * réécrit : toute URL mal tapée l'affichait, en anglais et sans style. Elle propose maintenant la sortie
 * la plus utile (le catalogue) plutôt qu'un cul-de-sac.
 */
@Component({
  selector: 'app-page404',
  imports: [RouterLink],
  templateUrl: './page404.html',
  styleUrl: './page404.scss',
})
export class Page404 {}
