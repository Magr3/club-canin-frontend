import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../environments/environment';

const TOKEN_KEY = 'club_canin_token';

export type RegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber?: string;
};

type LoginResponse = { token: string };

/** Profilo del chiamante da GET /profile/me (qualunque AppUser), con il `role` derivato. Mai la password. */
export type Profile = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  photo?: string | null;
  registrationDate: string;
  isAdmin: boolean;
  role: Role;
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  private readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly isLoggedIn = computed(() => this.token() !== null);

  // Ruolo del chiamante, unica fonte per guard e redirect (21a). Non è persistito: dopo un hard-reload
  // resta null finché ensureRole() non lo ri-recupera da /profile/me. Vive solo in memoria.
  private readonly _role = signal<Role | null>(null);
  readonly role = this._role.asReadonly();

  // Profilo del chiamante, memorizzato allo stesso titolo del ruolo e dalla stessa risposta: /profile/me
  // le porta entrambe, non ha senso richiamarla per il nome. Serve ai tre gusci d'area, che mostravano
  // un'etichetta fissa («Mon espace») al posto di chi è connesso. Come il ruolo, vive solo in memoria.
  private readonly _profile = signal<Profile | null>(null);
  readonly profile = this._profile.asReadonly();

  getToken(): string | null {
    return this.token();
  }

  register(payload: RegisterPayload): Observable<void> {
    return this.http.post<void>(`${this.api}/api/auth/register`, payload);
  }

  /**
   * Autentica e, a token ottenuto, recupera il profilo (con il `role`) da /profile/me. Emette il
   * profilo così che chi chiama (connexion) possa fare il redirect differenziato per ruolo.
   */
  login(email: string, password: string): Observable<Profile> {
    return this.http.post<LoginResponse>(`${this.api}/api/auth/login`, { email, password }).pipe(
      tap((res) => this.setToken(res.token)),
      switchMap(() => this.loadProfile()),
    );
  }

  logout(): void {
    this.token.set(null);
    this._role.set(null);
    this._profile.set(null);
    localStorage.removeItem(TOKEN_KEY);
  }

  /** Recupera il profilo del chiamante e memorizza `role` e profilo. */
  loadProfile(): Observable<Profile> {
    return this.http.get<Profile>(`${this.api}/profile/me`).pipe(
      tap((profile) => {
        this._role.set(profile.role);
        this._profile.set(profile);
      }),
    );
  }

  /**
   * Profilo corrente, garantito. Stessa logica di `ensureRole` — già noto lo restituisce subito, loggato
   * ma ignoto (hard-reload) lo recupera, non loggato è null — perché è la stessa risposta a portare i due.
   */
  ensureProfile(): Observable<Profile | null> {
    const known = this._profile();
    if (known !== null) {
      return of(known);
    }
    if (!this.isLoggedIn()) {
      return of(null);
    }
    return this.loadProfile();
  }

  /**
   * Ruolo corrente, garantito. Se già noto lo restituisce subito; se loggato ma ignoto (hard-reload)
   * lo recupera da /profile/me; se non loggato è null. Usato dal roleGuard.
   */
  ensureRole(): Observable<Role | null> {
    const known = this._role();
    if (known !== null) {
      return of(known);
    }
    if (!this.isLoggedIn()) {
      return of(null);
    }
    return this.loadProfile().pipe(map((profile) => profile.role));
  }

  private setToken(token: string): void {
    this.token.set(token);
    localStorage.setItem(TOKEN_KEY, token);
  }
}
