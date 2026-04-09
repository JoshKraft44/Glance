import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type FlagTargetType = 'user' | 'resume' | 'review';

@Injectable({ providedIn: 'root' })
export class FlagService {
  private readonly apiUrl = 'http://localhost:8080/api';

  constructor(private http: HttpClient) {}

  submitFlag(targetType: FlagTargetType, targetId: string, reason?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/flags`, { targetType, targetId, reason }, { withCredentials: true });
  }
}
