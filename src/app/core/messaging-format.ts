/**
 * Formattazione per la messaggistica. Le date arrivano in ISO senza fuso orario:
 * new Date le legge come ora locale.
 */

export function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
}

/** Data di una conversazione: "14h30" oggi, "Hier" ieri, "22 juil." quest'anno, "22/07/2026" prima. */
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

export function roleLabelOf(role: MessagingRole): string {
  if (role === 'COACH') return 'Moniteur';
  if (role === 'ADMIN') return 'Administration';
  return 'Membre';
}

/** Colore dell'avatar: ambra per l'amministrazione, viola per il coach, neutro per il socio. */
export function avatarClassOf(role: MessagingRole): string {
  if (role === 'ADMIN') return 'admin';
  if (role === 'MEMBER') return 'neutral';
  return 'coach';
}

/** Iniziali: "Sophie Martin" → "SM". */
export function initialsOf(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  const first = words[0].charAt(0);
  const second = words.length > 1 ? words[1].charAt(0) : '';
  return (first + second).toUpperCase();
}
