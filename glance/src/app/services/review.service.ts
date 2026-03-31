import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';

export interface ReviewPayload {
  resumeId: string;
  verdict: 'keep' | 'trash';
  feedback: string;
  reviewDuration: number;
}

export interface ReviewResponse {
  success: boolean;
  weightedScore: number;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private apiUrl = 'http://localhost:8080/api';

  constructor(private http: HttpClient) {}

  // TODO: replace stub with real HTTP call:
  // return this.http.post<ReviewResponse>(`${this.apiUrl}/reviews`, payload);
  submitReview(payload: ReviewPayload): Observable<ReviewResponse> {
    console.log('Submitting review (stub):', payload);
    return of({ success: true, weightedScore: 1.0 });
  }
}
