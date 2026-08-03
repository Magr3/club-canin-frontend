/**
 * Lecture du corps d'erreur du backend (`ApiError {message}`).
 *
 * **Un statut HTTP est une catégorie, pas une cause.** Chaque fois que le serveur peut refuser pour
 * plusieurs raisons sous le même code, le frontend qui en devine une écrit un message destiné à
 * devenir faux à la règle suivante. Le cas le plus net est le 409 de suppression : le
 * `DataIntegrityExceptionHandler` choisit le texte exact parmi **14 contraintes** («des messages»,
 * «des conversations», «des compétences acquises», «des cours», «des chiens»…) et les fiches
 * l'ignoraient pour en deviner une seule — un adhérent sans chien mais avec des messages lisait
 * «cet adhérent a des chiens ou des réservations».
 *
 * D'où cette fonction, unique point de lecture : afficher ce que le serveur dit, se rabattre sur un
 * texte local seulement quand il ne dit rien.
 */
export function apiErrorMessage(body: unknown): string | null {
  if (body && typeof body === 'object') {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }
  return null;
}
