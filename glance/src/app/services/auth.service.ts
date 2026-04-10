import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { API_BASE_URL, AUTH_API_BASE_URL } from '../shared/api';

export interface UpdateProfilePayload {
  displayName?: string;
  currentRole?: string;
  country?: string;
}

export interface SessionUser {
  user_id: number;
  email: string;
  user_type: string;
  reputation: number;
  created_at: string;
}

interface AuthMeResponse {
  user: SessionUser;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Frontend auth calls are routed to backend auth endpoints mounted at /api/auth.
  private readonly apiUrl = AUTH_API_BASE_URL;

  private currentUserSubject = new BehaviorSubject<SessionUser | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {
    // FE -> BE: GET /api/auth/me to restore session user on app startup.
    this.http
      .get<AuthMeResponse>(`${this.apiUrl}/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null))
      )
      .subscribe(user => this.currentUserSubject.next(user));
  }

  getCurrentUserSnapshot(): SessionUser | null {
    return this.currentUserSubject.value;
  }

  getCurrentUser(): Observable<SessionUser | null> {
    // FE -> BE: GET /api/auth/me used by route guards and auth checks.
    return this.http
      .get<AuthMeResponse>(`${this.apiUrl}/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null)),
        tap((user) => this.currentUserSubject.next(user))
      );
  }

  login(credentials: AuthCredentials): Observable<SessionUser> {
    // FE -> BE: POST /api/auth/login to create session cookie and return user.
    return this.http
      .post<AuthMeResponse>(`${this.apiUrl}/login`, credentials, {
        withCredentials: true
      })
      .pipe(
        map((response) => response.user),
        tap(user => this.currentUserSubject.next(user))
      );
  }

  signup(credentials: AuthCredentials): Observable<SessionUser> {
    // FE -> BE: POST /api/auth/signup to create account and log in immediately.
    return this.http
      .post<AuthMeResponse>(`${this.apiUrl}/signup`, credentials, {
        withCredentials: true
      })
      .pipe(
        map((response) => response.user),
        tap(user => this.currentUserSubject.next(user))
      );
  }

  beginGoogleLogin(): void {
    // FE -> BE: Redirect browser to /api/auth/google for OAuth handshake.
    window.location.href = `${this.apiUrl}/google`;
  }

  updateProfile(payload: UpdateProfilePayload): Observable<unknown> {
    return this.http.patch(`${API_BASE_URL}/users/me`, payload, { withCredentials: true });
  }

  logout(): Observable<void> {
    // FE -> BE: POST /api/auth/logout to clear server-side session.
    return this.http
      .post<void>(`${this.apiUrl}/logout`, {}, { withCredentials: true })
      .pipe(tap(() => this.currentUserSubject.next(null)));
  }
}
