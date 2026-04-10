import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

interface SessionUser {
  user_id: string;
  email: string;
  user_type: string;
  reputation: number;
  created_at: string;
}

interface AuthMeResponse {
  user: SessionUser;
}

interface UserStatsResponse {
  reviewsGiven: number;
  resumesUploaded: number;
  awardsEarned: number;
  reputation: number;
  reputationTitle: string;
  avgPassRate: number | null;
}

interface AwardItem {
  award_id: string;
  award_name: string;
  award_type: string;
  awarded_at: string;
}

interface UserAwardsResponse {
  awards: AwardItem[];
}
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

interface ResumeReview {
  review_id: string;
  resume_id: string;
  reviewer_id: string;
  verdict: 'pass' | 'fail';
  feedback: string | null;
  feedback_rating: 'up' | 'neutral' | 'down' | null;
  review_duration: number;
  created_at: string;
}
interface ResumeReviewsResponse {
  reviews: ResumeReview[];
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

  constructor( private http: HttpClient, private router: Router) {}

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
  isLoadingProfile = false;
  private allOwnedReviews: ResumeReview[] =[];
  private userStats: UserStatsResponse | null = null;
  private authUser: SessionUser | null = null;

  // Edit mode state
  isEditing = false;
  tempUserName = '';
  tempUserBio = '';

  stats = {
    // Integration target: GET /api/users/me/stats -> reputation
    reputationScore: 0,
    totalReviews:  0,
    currentStreak: '0 days',
    helpfulVotes: 0
  };

  performance = {
    // Integration target: /users/me/stats.avgPassRate or verdict aggregation
    keepRate: 0,
    avgReviewTime: 0,
    reviewsThisWeek: 0,
    feedbackQuality: 0
  };

  badges: Array<{ name: string; icon: string, earned: boolean; highlight: boolean}> = [];

  recentActivity: Array<{ title: string; date: string; verdict: 'Keep' | 'Trash'}> = []; // TODO: Replace with derived activity stream or backend activity endpoint.

  // TODO: Replace placeholder using auth identity source (AuthService current user or /api/auth/me).
  // If name/bio are introduced server-side, map from /api/users/me/profile.
  userName = 'User';
  userBio = 'Signed in user'; //eliminated placeholders so that they can be filled by the backend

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
    resumesReviewed: 0,
    helpfulFeedback: 0,
    peopleHelped: 0
  };

  level = {
    currentLevel: this.hasUploadedResume ? 5 : 1, // TODO: Connect to backend - user level based on activity
    levelTitle: 'New Reviewer', // TODO: Connect to backend - level title
    reviewsToNext: 5 // TODO: Connect to backend - reviews needed for next level
  };

  ngOnInit() {
    // Current state: uploaded resumes are loaded from backend.
    // Future: call a dedicated loadProfileSummary() that parallel-fetches
    // stats, awards, identity, and uploads, then maps all sections once.
    this.loadProfileData();
  }

  private loadProfileData(){
    this.isLoadingProfile = true;

    forkJoin({
      me: this.http.get<AuthMeResponse>( `${this.apiUrl}/auth/me`, { withCredentials: true}).pipe(catchError(() => of({user: null as unknown as SessionUser}))),
      stats: this.http
        .get<UserStatsResponse>(`${this.apiUrl}/users/me/stats`, { withCredentials: true })
        .pipe(catchError(() => of(null))),
      awards: this.http
        .get<UserAwardsResponse>(`${this.apiUrl}/users/me/awards`, { withCredentials: true })
        .pipe(catchError(() => of({ awards: [] as AwardItem[] }))),
      uploads: this.loadUploadedResumes()
    }).subscribe(({ me, stats, awards, uploads }) => {
      this.authUser = me.user ?? null;
      this.userStats = stats;
      this.uploadedResumes = uploads.items;
      this.allOwnedReviews = uploads.reviews;
      this.hasUploadedResume = uploads.items.length > 0;
      this.isLoadingUploads = false;

      this.applyIdentity();
      this.applyStats();
      this.applyAwards(awards.awards ?? []);
      this.applyReviewDerivedMetrics();

      this.isLoadingProfile = false;
    });
  }
  private applyIdentity() {
    const email = this.authUser?.email ?? '';
    const userType = (this.authUser?.user_type ?? 'standard').toString();
    const fallbackName = email ? email.split('@')[0] : 'User';

    this.userName = fallbackName
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());

    const reputationTitle = this.userStats?.reputationTitle || 'Newcomer';
    this.userBio = `${this.toTitleCase(userType)} reviewer • ${reputationTitle}`;
  }
  private applyStats() {
    const reviewsGiven = this.userStats?.reviewsGiven ?? 0;
    const reputation = this.userStats?.reputation ?? 0;
    const avgPassRate = this.userStats?.avgPassRate ?? 0;

    this.stats.reputationScore = reputation;
    this.stats.totalReviews = reviewsGiven;
    this.performance.keepRate = Math.round(avgPassRate);

    const level = this.getLevelFromReputation(reputation);
    this.level.currentLevel = level.level;
    this.level.levelTitle = level.title;
    this.level.reviewsToNext = Math.max(0, (level.nextThresholdReviews ?? reviewsGiven) - reviewsGiven);

    this.impact.resumesReviewed = reviewsGiven;
  }
  private applyAwards(awards: AwardItem[]) {
    const iconByType: Record<string, string> = {
      screener: '🔎',
      applicant: '📄',
      pass_rate: '📈',
      streak: '🔥',
      quality: '⭐',
      hidden: '🎖️'
    };

    this.badges = awards.map((award) => ({
      name: award.award_name,
      icon: iconByType[award.award_type] || '🏅',
      earned: true,
      highlight: true
    }));
  }
  private applyReviewDerivedMetrics() {
    const reviews = this.allOwnedReviews;
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const reviewsThisWeek = reviews.filter((review) => {
      const created = new Date(review.created_at);
      return !Number.isNaN(created.getTime()) && created >= weekAgo;
    }).length;

    const avgDurationMs = reviews.length
      ? reviews.reduce((sum, review) => sum + (review.review_duration || 0), 0) / reviews.length
      : 0;

    const helpfulVotes = reviews.filter((review) => review.feedback_rating === 'up').length;
    const ratedFeedback = reviews.filter((review) => review.feedback_rating !== null).length;
    const feedbackQuality = ratedFeedback ? (helpfulVotes / ratedFeedback) * 5 : 0;

    const uniqueHelpers = new Set(reviews.map((review) => review.reviewer_id)).size;

    this.stats.helpfulVotes = helpfulVotes;
    this.performance.reviewsThisWeek = reviewsThisWeek;
    this.performance.avgReviewTime = Number((avgDurationMs / 1000).toFixed(1));
    this.performance.feedbackQuality = Number(feedbackQuality.toFixed(1));

    this.impact.helpfulFeedback = helpfulVotes;
    this.impact.peopleHelped = uniqueHelpers;

    const streakDays = this.calculateRecentReviewStreak(reviews);
    this.stats.currentStreak = `${streakDays} day${streakDays === 1 ? '' : 's'}`;

    this.recentActivity = reviews
      .slice()
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5)
      .map((review) => {
        const uploaded = this.uploadedResumes.find((item) => item.resumeId === review.resume_id);
        return {
          title: uploaded?.resumeTitle || 'Resume review',
          date: this.formatDate(review.created_at),
          verdict: review.verdict === 'pass' ? 'Keep' : 'Trash'
        };
      });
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
    return this.http
      .get<{ groups: ResumeGroup[] }>(`${this.apiUrl}/resume-groups`, { withCredentials: true })
      .pipe(
        switchMap((response) => {
          const groups = response.groups ?? [];

          if (groups.length === 0) {
            return of({ items: [] as UploadedResumeItem[], reviews: [] as ResumeReview[] });
          }

          const requests = groups.map((group) =>
            this.http
              .get<ResumeGroupWithResumes>(`${this.apiUrl}/resume-groups/${group.group_id}`, {
                withCredentials: true
              })
              .pipe(catchError(() => of(null)))
          );

          return forkJoin(requests).pipe(
            switchMap((details) => {
              const validGroups = details.filter(
                (group): group is ResumeGroupWithResumes => Boolean(group)
              );

              const uploadedItems = validGroups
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
                );

              const reviewRequests = uploadedItems.map((item) =>
                this.http
                  .get<ResumeReviewsResponse>(`${this.apiUrl}/resumes/${item.resumeId}/reviews`, {
                    withCredentials: true
                  })
                  .pipe(
                    map((payload) => payload.reviews ?? []),
                    catchError(() => of([] as ResumeReview[]))
                  )
              );

              if (reviewRequests.length === 0) {
                return of({ items: uploadedItems, reviews: [] as ResumeReview[] });
              }

              return forkJoin(reviewRequests).pipe(
                map((reviewsByResume) => ({
                  items: uploadedItems,
                  reviews: reviewsByResume.flat()
                }))
              );
            })
          );
        }),
        catchError((error) => {
          this.uploadsError = error?.error?.error || 'Failed to load uploaded resumes.';
          return of({ items: [] as UploadedResumeItem[], reviews: [] as ResumeReview[] });
        })
      );
  }
  private formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toISOString().slice(0, 10);
  }
  private toTitleCase(value: string): string {
    return value
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
  private calculateRecentReviewStreak(reviews: ResumeReview[]): number {
    if (!reviews.length) {
      return 0;
    }

    const uniqueDays = Array.from(
      new Set(
        reviews
          .map((review) => this.formatDate(review.created_at))
          .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      )
    ).sort((a, b) => (a > b ? -1 : 1));

    let streak = 0;
    const current = new Date();

    for (const day of uniqueDays) {
      const dayDate = new Date(day);
      const diffDays = Math.floor((current.getTime() - dayDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays === streak) {
        streak += 1;
      } else if (diffDays > streak) {
        break;
      }
    }

    return streak;
  }
  private getLevelFromReputation(reputation: number): {
    level: number;
    title: string;
    nextThresholdReviews?: number;
  } {
    if (reputation >= 2000) {
      return { level: 6, title: 'Master Screener' };
    }
    if (reputation >= 1000) {
      return { level: 5, title: 'Senior Screener' };
    }
    if (reputation >= 600) {
      return { level: 4, title: 'Industry Insight', nextThresholdReviews: 100 };
    }
    if (reputation >= 300) {
      return { level: 3, title: 'Well Respected', nextThresholdReviews: 60 };
    }
    if (reputation >= 100) {
      return { level: 2, title: 'Trusted Voice', nextThresholdReviews: 30 };
    }

    return { level: 1, title: 'Newcomer', nextThresholdReviews: 10 };
  }
}
