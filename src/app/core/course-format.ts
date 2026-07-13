/**
 * Formattazioni condivise per le séance (charte graphique: orari alla francese, date leggibili).
 * Estratte per evitare la duplicazione tra le pagine che mostrano un corso (catalogue, reservation,
 * confirmation), sul modello di dog-age.ts.
 */

/** "09:00:00" → "09h00". */
export function formatTime(time: string): string {
  return time.slice(0, 5).replace(':', 'h');
}

/** "2026-04-15" → "Mercredi 15 avril 2026" (première lettre en majuscule). */
export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
