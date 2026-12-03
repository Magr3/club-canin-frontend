// Environment di produzione (sostituisce environment.ts nel build production, vedi angular.json).
// Da cambiare: apiUrl con l'URL vero del backend, che deve essere permesso dal CORS (SecurityConfig).
export const environment = {
  production: true,
  apiUrl: 'https://api.club-canin.example',
};
