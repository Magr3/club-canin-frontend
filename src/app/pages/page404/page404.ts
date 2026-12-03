import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Pagina 404, con un link al catalogo e uno alla home. */
@Component({
  selector: 'app-page404',
  imports: [RouterLink],
  templateUrl: './page404.html',
  styleUrl: './page404.scss',
})
export class Page404 {}
