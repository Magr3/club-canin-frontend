/**
 * Legge il messaggio d'errore del backend ({ message }).
 * Meglio mostrare il messaggio del server che indovinarlo dallo status:
 * lo stesso codice (es. 409) può avere cause diverse.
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
