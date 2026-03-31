import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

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

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = 'http://localhost:8080/api/auth';

  constructor(private http: HttpClient) {}

  getCurrentUser(): Observable<SessionUser | null> {
    return this.http
      .get<AuthMeResponse>(`${this.apiUrl}/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null))
      );
  }

  beginGoogleLogin(): void {
    window.location.href = `${this.apiUrl}/google`;
  }

  logout(): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/logout`,
      {},
      { withCredentials: true }
    );
  }
}
