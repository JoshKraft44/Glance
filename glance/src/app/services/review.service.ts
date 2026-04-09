import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ReviewPayload {
  resumeId: string;
  verdict: 'keep' | 'trash';
  feedback: string;
  reviewDuration: number;
}

export interface AssignedResume {
  resumeId: string;
  jobTitle: string;
  industry: string;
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
  industry?: string | null;
  file_url: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  // Used for absolute file URLs when backend returns relative upload paths.
  private readonly backendBaseUrl = 'http://localhost:8080';
  // Frontend review calls are routed to backend endpoints mounted at /api.
  private readonly apiUrl = 'http://localhost:8080/api';

  constructor(private http: HttpClient) {}

  private resolveResumeFileUrl(fileUrl: string): string {
    if (!fileUrl) {
      return '';
    }

    if (/^https?:\/\//i.test(fileUrl)) {
      return fileUrl;
    }

    // Backend returns relative upload paths (e.g. uploads/seed/foo.pdf); make them browser-loadable.
    const normalizedPath = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
    return `${this.backendBaseUrl}${normalizedPath}`;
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
          industry: response.industry ?? 'General',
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
