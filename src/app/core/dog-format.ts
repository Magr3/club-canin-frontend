/** Formattazione per i cani (iniziale dell'avatar, sesso, colore). */

export function dogInitial(name: string): string {
  return name.charAt(0).toUpperCase();
}

export function dogSexLabel(sex: Sex): string {
  return sex === 'FEMALE' ? 'Femelle' : 'Mâle';
}

/** Colore dell'avatar: rosa femmina, blu maschio. */
export function dogAvatarClass(sex: Sex): string {
  return sex === 'FEMALE' ? 'dog-avatar-f' : 'dog-avatar-m';
}
