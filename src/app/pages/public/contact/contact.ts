import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Page de contact — **les canaux qui existent, et rien d'autre**.
 *
 * <b>Ce qui a été retiré.</b> La page portait un formulaire complet (prénom, nom, email, sujet, message,
 * consentement RGPD) dont le `onSubmit()` ne faisait qu'un `// TODO: inviare al backend` suivi de
 * `success.set(true)` : il **affirmait** « Votre message a bien été envoyé ! » sans qu'aucune requête ne
 * parte. Il n'existe aucun endpoint de contact — et n'en garder que la validation, en supprimant
 * seulement la bannière, aurait été pire : celui qui écrit ne saurait même pas qu'il a été ignoré.
 *
 * <b>Ce que ça dit du périmètre.</b> Le club a un canal pour ses adhérents — la messagerie interne, avec
 * sa matrice de destinataires et son cloisonnement RGPD — et n'en a pas pour les visiteurs anonymes,
 * parce qu'il n'a pas été modélisé. Montrer l'adresse directe aux non-inscrits et la messagerie aux
 * adhérents dit exactement cela, au lieu de simuler une fonction absente.
 *
 * L'adresse affichée est celle qui figurait déjà dans le pied de page et dans les coordonnées ci-contre
 * (`contact&#64;clubcanin.fr`), pas une nouvelle : `admin&#64;club.fr` du jeu d'essai est un compte
 * technique de la messagerie, pas l'adresse publique du club.
 *
 * <b>Retiré aussi (B7).</b> Les pastilles Facebook/Instagram (`href="#"`, aucun compte derrière) et le
 * bloc « Carte interactive » — un cadre vide qui annonçait une carte qui n'a jamais existé.
 */
@Component({
  selector: 'app-contact',
  imports: [RouterLink],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
})
export class Contact {}
