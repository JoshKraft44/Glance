import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { API_BASE_URL } from '../shared/api';

interface UploadFileResponse {
  fileUrl: string;
}

interface ResumeGroupResponse {
  group_id: string;
}

interface JobTitlesResponse {
  jobTitles: string[];
}

export interface CreatedResumeResponse {
  resume_id: string;
  group_id: string;
  version: number;
  file_url: string;
}

@Injectable({
  providedIn: 'root'
})
export class UploadService {
  // Frontend upload calls are routed to backend endpoints mounted at /api.
  private readonly apiUrl = API_BASE_URL;

  constructor(private http: HttpClient) {}

  getJobTitles(): Observable<string[]> {
    return this.http.get<JobTitlesResponse>(`${this.apiUrl}/job-titles`).pipe(
      map((response) => response.jobTitles ?? [])
    );
  }

  uploadFile(file: File): Observable<UploadFileResponse> {
    // FE -> BE: POST /api/uploads accepts multipart/form-data with field name "file".
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<UploadFileResponse>(`${this.apiUrl}/uploads`, formData, {
      withCredentials: true
    });
  }

  createResume(groupId: string, fileUrl: string): Observable<CreatedResumeResponse> {
    // FE -> BE: POST /api/resume-groups/:groupId/resumes stores uploaded file URL as a resume version.
    return this.http.post<CreatedResumeResponse>(
      `${this.apiUrl}/resume-groups/${groupId}/resumes`,
      { fileUrl },
      { withCredentials: true }
    );
  }

  getIndustries(): Observable<string[]> {
    return this.http.get<{ industries: string[] }>(`${this.apiUrl}/industries`).pipe(
      map((response) => response.industries ?? [])
    );
  }

  createResumeGroup(
    resumeTitle: string,
    jobTitle: string,
    industry?: string
  ): Observable<ResumeGroupResponse> {
    // FE -> BE: POST /api/resume-groups creates a group tied to the authenticated user.
    return this.http.post<ResumeGroupResponse>(
      `${this.apiUrl}/resume-groups`,
      { resumeTitle, jobTitle, industry: industry || null },
      { withCredentials: true }
    );
  }

  submitNewTrack(
    file: File,
    resumeTitle: string,
    jobTitle: string
  ): Observable<CreatedResumeResponse> {
    // FE -> BE chain:
    // 1) /api/uploads -> returns fileUrl
    // 2) /api/resume-groups -> returns group_id
    // 3) /api/resume-groups/:groupId/resumes -> creates resume version
    return this.uploadFile(file).pipe(
      switchMap((uploadResult) =>
        this.createResumeGroup(resumeTitle, jobTitle).pipe(
          switchMap((group) => this.createResume(group.group_id, uploadResult.fileUrl))
        )
      )
    );
  }

  submitNewVersion(file: File, groupId: string): Observable<CreatedResumeResponse> {
    return this.uploadFile(file).pipe(
      switchMap((uploadResult) => this.createResume(groupId, uploadResult.fileUrl))
    );
  }
}
