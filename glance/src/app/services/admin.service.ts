import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL, resolvePublicPath } from '../shared/api';

export interface AdminUser {
  user_id: number;
  email: string;
  user_type: string;
  reputation: number;
  is_banned: boolean;
  banned_at: string | null;
  ban_reason: string | null;
  admin_notes: string | null;
  created_at: string;
}

export interface AdminFlag {
  flag_id: number;
  reporter_id: number;
  target_type: string;
  target_id: number;
  reason: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  file_url: string | null;
  target_user_id: string | null;
  target_email: string | null;
  target_is_banned: boolean | null;
  target_user_type: string | null;
  review_resume_id: string | null;
  review_job_title: string | null;
}

export interface AdminResume {
  resume_id: string;
  group_id: string;
  job_title: string;
  version: number;
  file_url: string;
  aggregated_score: number;
  upload_date: string;
}

export interface AdminLog {
  log_id: number;
  admin_id: number;
  action: string;
  target_id: number;
  details: string | null;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly apiUrl = API_BASE_URL;

  fileUrl(path: string): string {
    return resolvePublicPath(path);
  }

  constructor(private http: HttpClient) {}

  listUsers(banned?: boolean): Observable<AdminUser[]> {
    let params = new HttpParams();
    if (banned !== undefined) params = params.set('banned', String(banned));
    return this.http.get<AdminUser[]>(`${this.apiUrl}/admin/users`, { params, withCredentials: true });
  }

  updateRole(userId: number, userType: string): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.apiUrl}/admin/users/${userId}/role`, { userType }, { withCredentials: true });
  }

  banUser(userId: number | string, reason?: string): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.apiUrl}/admin/users/${userId}/ban`, { reason }, { withCredentials: true });
  }

  unbanUser(userId: number | string): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.apiUrl}/admin/users/${userId}/unban`, {}, { withCredentials: true });
  }

  listFlags(status?: string): Observable<AdminFlag[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<AdminFlag[]>(`${this.apiUrl}/admin/flags`, { params, withCredentials: true });
  }

  updateFlag(flagId: number, status: 'reviewed' | 'dismissed'): Observable<AdminFlag> {
    return this.http.put<AdminFlag>(`${this.apiUrl}/admin/flags/${flagId}`, { status }, { withCredentials: true });
  }

  listLogs(): Observable<AdminLog[]> {
    return this.http.get<AdminLog[]>(`${this.apiUrl}/admin/logs`, { withCredentials: true });
  }

  getUserResumes(userId: string): Observable<AdminResume[]> {
    return this.http.get<AdminResume[]>(`${this.apiUrl}/admin/users/${userId}/resumes`, { withCredentials: true });
  }

  getUser(userId: string): Observable<AdminUser> {
    return this.http.get<AdminUser>(`${this.apiUrl}/admin/users/${userId}`, { withCredentials: true });
  }

  updateReputation(userId: string, reputation: number): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.apiUrl}/admin/users/${userId}/reputation`, { reputation }, { withCredentials: true });
  }

  updateNotes(userId: string, notes: string): Observable<{ user_id: string; admin_notes: string | null }> {
    return this.http.put<{ user_id: string; admin_notes: string | null }>(`${this.apiUrl}/admin/users/${userId}/notes`, { notes }, { withCredentials: true });
  }

  deleteReview(reviewId: string): Observable<{ deleted: boolean; review_id: string }> {
    return this.http.delete<{ deleted: boolean; review_id: string }>(`${this.apiUrl}/admin/reviews/${reviewId}`, { withCredentials: true });
  }

  deleteResume(resumeId: string): Observable<{ deleted: boolean; resume_id: string }> {
    return this.http.delete<{ deleted: boolean; resume_id: string }>(`${this.apiUrl}/admin/resumes/${resumeId}`, { withCredentials: true });
  }
}
