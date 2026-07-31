/**
 * Formattazioni d'affichage condivise per un chien (initiale d'avatar, sexe, teinte). Estratte sul modello
 * di `member-format.ts` per evitare la duplicazione tra le pagine admin chiens (liste + fiche, ticket 37j) :
 * unica sede di « sexe → libellé / teinte » et de l'initiale, comme `dog-age.ts` l'est pour l'âge.
 */

export function dogInitial(name: string): string {
  return name.charAt(0).toUpperCase();
}

export function dogSexLabel(sex: Sex): string {
  return sex === 'FEMALE' ? 'Femelle' : 'Mâle';
}

/** Classe de teinte de l'avatar : rose femelle / bleu mâle (charte des maquettes 11 / 11b). */
export function dogAvatarClass(sex: Sex): string {
  return sex === 'FEMALE' ? 'dog-avatar-f' : 'dog-avatar-m';
}
