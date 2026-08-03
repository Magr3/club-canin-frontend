/**
 * Formattazioni condivise per la messagistica (charte graphique: orari alla francese).
 * I timestamp del Contratto API sono ISO senza fuso ("YYYY-MM-DDTHH:mm:ss"): `new Date` li legge
 * come ora locale. Estratte per riuso tra la pagina messagerie e la card dashboard « Mes messages ».
 */

/** "2026-07-22T14:30:00" → "14h30" (heure d'un message dans le fil). */
export function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
}

/**
 * Horodatage compact d'une conversation (liste + card dashboard) : « 14h30 » si aujourd'hui,
 * « Hier » si la veille, « 22 juil. » dans l'année, « 22/07/2026 » au-delà.
 */
export function formatConversationWhen(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (dayDiff <= 0) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  }
  if (dayDiff === 1) {
    return 'Hier';
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Libellé français du rôle d'un interlocuteur/contact. */
export function roleLabelOf(role: MessagingRole): string {
  if (role === 'COACH') return 'Moniteur';
  if (role === 'ADMIN') return 'Administration';
  return 'Membre';
}

/**
 * Classe CSS de l'avatar selon le rôle. Les teintes distinguent les rôles *notables* — ambre pour
 * l'Administration, mauve pour le moniteur ; le membre, cas courant, reste en teinte neutre : une
 * pastille ne colore que ce qui vaut la peine d'être distingué.
 * (Charte = le code, pas les maquettes : la maquette Admin invertit la paire mauve/ambre, elle est
 * dépassée. La neutre est celle introduite pour la composition sans rôle, ici avec un second sens :
 * « rôle connu mais non notable ».)
 */
export function avatarClassOf(role: MessagingRole): string {
  if (role === 'ADMIN') return 'admin';
  if (role === 'MEMBER') return 'neutral';
  return 'coach';
}

/** Initiales pour l'avatar : « Sophie Martin » → « SM », « Club Canin (Administration) » → « CC ». */
export function initialsOf(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  const first = words[0].charAt(0);
  const second = words.length > 1 ? words[1].charAt(0) : '';
  return (first + second).toUpperCase();
}
