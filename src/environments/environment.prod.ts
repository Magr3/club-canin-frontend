// Environment di produzione. Sostituito a environment.ts nel build `production`
// tramite `fileReplacements` in angular.json.
//
// PLACEHOLDER: aggiornare `apiUrl` con l'URL reale del backend prima del deploy
// (o sostituirlo in CI). Deve corrispondere all'origine consentita dal CORS del
// backend (SecurityConfig).
export const environment = {
  production: true,
  apiUrl: 'https://api.club-canin.example',
};
