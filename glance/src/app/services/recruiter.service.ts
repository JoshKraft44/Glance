import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../shared/api';

export interface RecruiterVerification {
  verification_id: string;
  user_id: string;
  linkedin_url: string | null;
  company: string;
  job_title: string;
  status: 'pending' | 'approved' | 'denied';
  created_at: string;
  reviewed_at: string | null;
}

export interface SubmitVerificationPayload {
  company: string;
  jobTitle: string;
  linkedinUrl?: string;
}

@Injectable({ providedIn: 'root' })
export class RecruiterService {
  private readonly apiUrl = API_BASE_URL;

  constructor(private http: HttpClient) {}

  getMyVerification(): Observable<RecruiterVerification> {
    return this.http.get<RecruiterVerification>(`${this.apiUrl}/recruiter/verify`, { withCredentials: true });
  }

  submitVerification(payload: SubmitVerificationPayload): Observable<RecruiterVerification> {
    return this.http.post<RecruiterVerification>(`${this.apiUrl}/recruiter/verify`, payload, { withCredentials: true });
  }

  listVerifications(status?: string): Observable<RecruiterVerification[]> {
    const params = status ? `?status=${status}` : '';
    return this.http.get<RecruiterVerification[]>(`${this.apiUrl}/admin/recruiter/verifications${params}`, { withCredentials: true });
  }

  updateVerification(verificationId: string, status: 'approved' | 'denied'): Observable<RecruiterVerification> {
    return this.http.put<RecruiterVerification>(
      `${this.apiUrl}/admin/recruiter/verifications/${verificationId}`,
      { status },
      { withCredentials: true }
    );
  }
}
