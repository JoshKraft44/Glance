import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

interface ResumeGroup {
  group_id: string;
  resume_title: string;
  job_title: string;
}

interface ResumeVersion {
  resume_id: string;
  version: number;
  file_url: string;
  aggregated_score: number;
  upload_date: string;
}

interface ResumeGroupWithResumes extends ResumeGroup {
  resumes: ResumeVersion[];
}

interface UploadedResumeItem {
  resumeId: string;
  resumeTitle: string;
  jobTitle: string;
  version: number;
  aggregatedScore: number;
  uploadDate: string;
  fileUrl: string;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  private readonly backendBaseUrl = 'http://localhost:8080';
  private readonly apiUrl = 'http://localhost:8080/api';

  constructor(private http: HttpClient) {}

  // TODO: Replace with actual resume data from backend
  // This will determine if user has uploaded any resumes
  hasUploadedResume = false;
  uploadedResumes: UploadedResumeItem[] = [];
  isLoadingUploads = false;
  uploadsError = '';

  // Edit mode state
  isEditing = false;
  tempUserName = '';
  tempUserBio = '';

  stats = {
    reputationScore: this.hasUploadedResume ? 247 : 0, // TODO: Connect to backend - calculated from resume performance
    totalReviews: this.hasUploadedResume ? 67 : 0, // TODO: Connect to backend - total reviews given by user
    currentStreak: this.hasUploadedResume ? '5 days' : '0 days', // TODO: Connect to backend - consecutive review days
    helpfulVotes: this.hasUploadedResume ? 42 : 0 // TODO: Connect to backend - helpful votes received
  };

  performance = {
    keepRate: this.hasUploadedResume ? 68 : 0, // TODO: Connect to backend - percentage of "Keep" decisions
    avgReviewTime: this.hasUploadedResume ? 8.2 : 0, // TODO: Connect to backend - average time per review
    reviewsThisWeek: this.hasUploadedResume ? 23 : 0, // TODO: Connect to backend - reviews completed this week
    feedbackQuality: this.hasUploadedResume ? 4.8 : 0 // TODO: Connect to backend - quality score based on helpful votes
  };

  badges = this.hasUploadedResume ? [
    { name: 'First Review', icon: '🎯', earned: true, highlight: true },
    { name: '10 Reviews', icon: '⚡', earned: true, highlight: true },
    { name: '50 Reviews', icon: '🔥', earned: true, highlight: true },
    { name: '100 Reviews', icon: '💎', earned: false, highlight: false },
    { name: 'Helpful Reviewer', icon: '⭐', earned: true, highlight: true },
    { name: 'Speed Demon', icon: '⚡', earned: false, highlight: false },
    { name: 'Consistency King', icon: '👑', earned: false, highlight: false },
    { name: 'Detailed Feedback', icon: '📝', earned: true, highlight: true }
  ] : []; // TODO: Connect to backend - badges earned based on review activity

  recentActivity = this.hasUploadedResume ? [
    { title: 'Senior Product Manager', date: '2026-02-09', verdict: 'Keep' },
    { title: 'UX Designer', date: '2026-02-09', verdict: 'Keep' },
    { title: 'Software Engineer', date: '2026-02-09', verdict: 'Trash' },
    { title: 'Marketing Manager', date: '2026-02-08', verdict: 'Keep' },
    { title: 'Marketing Manager', date: '2026-02-08', verdict: 'Trash' }
  ] : []; // TODO: Connect to backend - recent reviews given by user

  // TODO: Replace this placeholder with backend-authenticated user info
  // e.g. from a user service after login (JWT / session token) is implemented.
  userName = 'Jane Doe';
  userBio = 'User Provided Bio';

  // Edit methods
  startEditing() {
    this.isEditing = true;
    this.tempUserName = this.userName;
    this.tempUserBio = this.userBio;
  }

  saveChanges() {
    this.userName = this.tempUserName;
    this.userBio = this.tempUserBio;
    this.isEditing = false;
    // TODO: Connect to backend - save user profile changes
  }

  cancelEditing() {
    this.isEditing = false;
    this.tempUserName = '';
    this.tempUserBio = '';
  }

  impact = {
    resumesReviewed: this.hasUploadedResume ? 68 : 0, // TODO: Connect to backend - total resumes reviewed by user
    helpfulFeedback: this.hasUploadedResume ? 42 : 0, // TODO: Connect to backend - feedback marked as helpful
    peopleHelped: this.hasUploadedResume ? 54 : 0 // TODO: Connect to backend - unique users helped
  };

  level = {
    currentLevel: this.hasUploadedResume ? 5 : 1, // TODO: Connect to backend - user level based on activity
    levelTitle: this.hasUploadedResume ? 'Regular Contributor' : 'New Reviewer', // TODO: Connect to backend - level title
    reviewsToNext: this.hasUploadedResume ? 68 : 5 // TODO: Connect to backend - reviews needed for next level
  };

  ngOnInit() {
    this.loadUploadedResumes();
  }

  private resolveResumeFileUrl(fileUrl: string): string {
    if (!fileUrl) {
      return '';
    }

    if (/^https?:\/\//i.test(fileUrl)) {
      return fileUrl;
    }

    const normalizedPath = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
    return `${this.backendBaseUrl}${normalizedPath}`;
  }

  private loadUploadedResumes() {
    this.isLoadingUploads = true;
    this.uploadsError = '';

    // FE -> BE: GET /api/resume-groups then GET /api/resume-groups/:groupId per group.
    this.http
      .get<{ groups: ResumeGroup[] }>(`${this.apiUrl}/resume-groups`, { withCredentials: true })
      .pipe(
        switchMap((response) => {
          const groups = response.groups ?? [];

          if (groups.length === 0) {
            return of([] as UploadedResumeItem[]);
          }

          const requests = groups.map((group) =>
            this.http
              .get<ResumeGroupWithResumes>(`${this.apiUrl}/resume-groups/${group.group_id}`, {
                withCredentials: true
              })
              .pipe(catchError(() => of(null)))
          );

          return forkJoin(requests).pipe(
            map((details) =>
              details
                .filter((group): group is ResumeGroupWithResumes => Boolean(group))
                .flatMap((group) =>
                  (group.resumes ?? []).map((resume) => ({
                    resumeId: resume.resume_id,
                    resumeTitle: group.resume_title,
                    jobTitle: group.job_title,
                    version: resume.version,
                    aggregatedScore: resume.aggregated_score,
                    uploadDate: resume.upload_date,
                    fileUrl: this.resolveResumeFileUrl(resume.file_url)
                  }))
                )
                .sort(
                  (a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()
                )
            )
          );
        }),
        catchError((error) => {
          this.uploadsError = error?.error?.error || 'Failed to load uploaded resumes.';
          return of([] as UploadedResumeItem[]);
        })
      )
      .subscribe((items) => {
        this.uploadedResumes = items;
        this.hasUploadedResume = items.length > 0;
        this.isLoadingUploads = false;
      });
  }
}
