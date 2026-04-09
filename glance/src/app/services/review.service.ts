import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { API_BASE_URL, resolvePublicPath } from '../shared/api';

export interface ReviewPayload {
  resumeId: string;
  verdict: 'keep' | 'trash';
  feedback: string;
  reviewDuration: number;
}

export interface AssignedResume {
  resumeId: string;
  jobTitle: string;
  fileUrl: string;
}

export interface ReviewResponse {
  reviewId: string;
  aggregatedScore: number;
  updatedReputation: number | null;
}

interface NextResumeApiResponse {
  resume_id: string;
  job_title: string;
  file_url: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  // Frontend review calls are routed to backend endpoints mounted at /api.
  private readonly apiUrl = API_BASE_URL;

  constructor(private http: HttpClient) {}

  private resolveResumeFileUrl(fileUrl: string): string {
    // Backend may return absolute URLs today; prefer same-origin relative paths when available.
    return resolvePublicPath(fileUrl);
  }

  getNextResume(): Observable<AssignedResume> {
    // FE -> BE: GET /api/reviews/next fetches one reviewable resume for this user.
    return this.http
      .get<NextResumeApiResponse>(`${this.apiUrl}/reviews/next`, {
        withCredentials: true
      })
      .pipe(
        // Convert snake_case API response into the camelCase model used by the component.
        map((response) => ({
          resumeId: response.resume_id,
          jobTitle: response.job_title,
          fileUrl: this.resolveResumeFileUrl(response.file_url)
        }))
      );
  }

  submitReview(payload: ReviewPayload): Observable<ReviewResponse> {
    // FE -> BE: POST /api/reviews submits keep/trash verdict and feedback.
    return this.http.post<ReviewResponse>(`${this.apiUrl}/reviews`, payload, {
      withCredentials: true
    });
  }
}
