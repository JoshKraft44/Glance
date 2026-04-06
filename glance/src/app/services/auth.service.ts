import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';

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
  private readonly apiUrl = 'http://localhost:8080/api/auth';

  private currentUserSubject = new BehaviorSubject<SessionUser | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {
    this.http
      .get<AuthMeResponse>(`${this.apiUrl}/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null))
      )
      .subscribe(user => this.currentUserSubject.next(user));
  }

  getCurrentUser(): Observable<SessionUser | null> {
    return this.http
      .get<AuthMeResponse>(`${this.apiUrl}/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null))
      );
  }

  login(credentials: AuthCredentials): Observable<SessionUser> {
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
    window.location.href = `${this.apiUrl}/google`;
  }

  logout(): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/logout`, {}, { withCredentials: true })
      .pipe(tap(() => this.currentUserSubject.next(null)));
  }
}
