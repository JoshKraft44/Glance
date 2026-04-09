import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../shared/api';

export type FlagTargetType = 'user' | 'resume' | 'review';

@Injectable({ providedIn: 'root' })
export class FlagService {
  private readonly apiUrl = API_BASE_URL;

  constructor(private http: HttpClient) {}

  submitFlag(targetType: FlagTargetType, targetId: string, reason?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/flags`, { targetType, targetId, reason }, { withCredentials: true });
  }
}
