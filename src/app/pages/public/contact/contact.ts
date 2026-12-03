import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Pagina contatti. Prima c'era un form che non inviava niente ma diceva "message envoyé":
 * non esiste un endpoint di contatto, quindi mostro solo l'email del club e la messaggistica interna.
 */
@Component({
  selector: 'app-contact',
  imports: [RouterLink],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
})
export class Contact {}
