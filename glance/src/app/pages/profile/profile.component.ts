import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

interface ResumeGroup {
  group_id: string;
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

  /*
    Profile FE->BE integration blueprint (no behavior changes in this file yet):

    1) Identity data (name/email/reputation)
       - Endpoint to use now: GET /api/auth/me (already used in AuthService).
       - If profile display fields are needed beyond auth payload (display name, bio), add:
         GET /api/users/me/profile and PATCH /api/users/me/profile.
       - FE mapping target: userName, userBio, stats.reputationScore.

    2) Stats + performance cards
       - Existing endpoint: GET /api/users/me/stats.
       - Current backend returns: reviewsGiven, resumesUploaded, awardsEarned,
         reputation, reputationTitle, avgPassRate.
       - FE mapping examples:
         stats.totalReviews <- reviewsGiven
         stats.reputationScore <- reputation
         performance.keepRate <- avgPassRate (or derived from review verdict history)

    3) Badges section
       - Existing endpoint: GET /api/users/me/awards.
       - FE should map each award_name to icon/highlight presentation rules locally.
       - Keep raw backend values in memory to avoid hardcoding award names in HTML.

    4) Uploaded resumes list
       - Already partially wired via /api/resume-groups and /api/resume-groups/:groupId.
       - Keep this as source-of-truth for uploaded resume history shown on profile page.

    5) Recent activity
       - Not currently exposed as a dedicated endpoint.
       - Short-term FE-only approach: derive from fetched review/resume timestamps.
       - Long-term: add a compact backend activity feed endpoint.

    6) Loading strategy to avoid flicker
       - Prefer parallel requests with forkJoin for independent cards:
         /users/me/stats + /users/me/awards + uploaded resumes.
       - Keep separate error states per section so one failure does not blank the page.
  */

  // Uploaded resume state is already backend-driven and can be reused by other profile widgets.
  hasUploadedResume = false;
  uploadedResumes: UploadedResumeItem[] = [];
  isLoadingUploads = false;
  uploadsError = '';

  // Edit mode state
  isEditing = false;
  tempUserName = '';
  tempUserBio = '';

  stats = {
    // Integration target: GET /api/users/me/stats -> reputation
    reputationScore: this.hasUploadedResume ? 247 : 0, // TODO: Connect to backend - calculated from resume performance
    // Integration target: GET /api/users/me/stats -> reviewsGiven
    totalReviews: this.hasUploadedResume ? 67 : 0, // TODO: Connect to backend - total reviews given by user
    // Integration target: derive from review timeline or future backend streak field
    currentStreak: this.hasUploadedResume ? '5 days' : '0 days', // TODO: Connect to backend - consecutive review days
    // Integration target: derive from review feedback_rating counts or future dedicated endpoint
    helpfulVotes: this.hasUploadedResume ? 42 : 0 // TODO: Connect to backend - helpful votes received
  };

  performance = {
    // Integration target: /users/me/stats.avgPassRate or verdict aggregation
    keepRate: this.hasUploadedResume ? 68 : 0, // TODO: Connect to backend - percentage of "Keep" decisions
    // Integration target: compute from reviews.review_duration once available in FE data source
    avgReviewTime: this.hasUploadedResume ? 8.2 : 0, // TODO: Connect to backend - average time per review
    // Integration target: derive using created_at >= now - 7 days
    reviewsThisWeek: this.hasUploadedResume ? 23 : 0, // TODO: Connect to backend - reviews completed this week
    // Integration target: ratio of up/neutral/down feedback ratings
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
  ] : []; // TODO: Replace with GET /api/users/me/awards mapping award_name -> icon/highlight.

  recentActivity = this.hasUploadedResume ? [
    { title: 'Senior Product Manager', date: '2026-02-09', verdict: 'Keep' },
    { title: 'UX Designer', date: '2026-02-09', verdict: 'Keep' },
    { title: 'Software Engineer', date: '2026-02-09', verdict: 'Trash' },
    { title: 'Marketing Manager', date: '2026-02-08', verdict: 'Keep' },
    { title: 'Marketing Manager', date: '2026-02-08', verdict: 'Trash' }
  ] : []; // TODO: Replace with derived activity stream or backend activity endpoint.

  // TODO: Replace placeholder using auth identity source (AuthService current user or /api/auth/me).
  // If name/bio are introduced server-side, map from /api/users/me/profile.
  userName = 'Jane Doe';
  userBio = 'User Provided Bio';

  // Edit methods
  startEditing() {
    this.isEditing = true;
    this.tempUserName = this.userName;
    this.tempUserBio = this.userBio;
  }

  saveChanges() {
    // Wiring plan for profile edits:
    // 1) Validate temp values locally.
    // 2) PATCH /api/users/me/profile with { displayName, bio }.
    // 3) On success: update userName/userBio and exit edit mode.
    // 4) On error: keep edit mode open and surface error near Save button.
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
    // Current state: uploaded resumes are loaded from backend.
    // Future: call a dedicated loadProfileSummary() that parallel-fetches
    // stats, awards, identity, and uploads, then maps all sections once.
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

    // FE -> BE contract for uploads list:
    // 1) GET /api/resume-groups -> list groups owned by current user.
    // 2) GET /api/resume-groups/:groupId for each group -> versions under that title.
    // 3) Flatten all versions into UI rows and sort newest first.
    // Notes:
    // - Each group request failure is tolerated so one bad group does not fail the entire page.
    // - Relative file paths are normalized to absolute URLs for browser previews/downloads.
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