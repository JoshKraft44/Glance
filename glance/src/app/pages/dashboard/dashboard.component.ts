import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError, map, retry, switchMap } from 'rxjs/operators';
import { AuthService, SessionUser } from '../../services/auth.service';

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
  aggregated_feedback: string | null;
  upload_date: string;
}

interface ResumeGroupWithResumes extends ResumeGroup {
  resumes: ResumeVersion[];
}

interface ResumeReview {
  review_id: string;
  reviewer_id: number;
  verdict: 'pass' | 'fail';
  feedback: string | null;
  created_at: string;
}

interface DashboardResumeCard {
  groupId: string;
  latestResumeId: string;
  resumeTitle: string;
  jobTitle: string;
  fileUrl: string;
  passRate: number;
  reviews: number | null;
  versions: number;
  selected: boolean;
}

interface VersionHistoryItem {
  version: string;
  resumeId: string;
  fileUrl: string;
  aggregatedFeedback: string;
  reviews: number;
  date: string;
  score: number;
}

interface RecentFeedbackItem {
  name: string;
  role: string;
  time: string;
  verdict: 'Keep' | 'Trash';
  positives: string[];
  negatives: string[];
}

interface FeedbackTheme {
  label: string;
  value: number;
  positive: boolean;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly apiUrl = 'http://localhost:8080/api';
  private readonly backendBaseUrl = 'http://localhost:8080';

  constructor(
    private router: Router,
    private authService: AuthService,
    private http: HttpClient
  ) {}

  ngOnInit() {
    // Route activation can occur before auth/session hydration completes.
    // When user state resolves, refresh dashboard automatically.
    this.authUserSubscription = this.authService.currentUser$.subscribe((user) => {
      this.handleAuthUserAvailability(user);
    });

    this.loadDashboardData();
  }

  ngOnDestroy() {
    this.authUserSubscription?.unsubscribe();
  }

  onLogout() {
    this.authService.logout().subscribe({
      next: () => {
        localStorage.removeItem('glance-user');
        this.router.navigate(['/login']);
      },
      error: () => {
        localStorage.removeItem('glance-user');
        this.router.navigate(['/login']);
      }
    });
  }

  resumes: DashboardResumeCard[] = [];
  isLoadingResumes = false;
  hasLoadedResumes = false;
  loadError = '';
  selectedResumeTitle = '';
  selectedJobTitle = '';
  selectedGroupId = '';
  selectedUploadDate = '';
  selectedAggregatedFeedback = '';
  selectedReviewCount = 0;
  selectedPassRate = 0;
  selectedKeepCount = 0;
  selectedTrashCount = 0;
  selectedResumeId = '';
  selectedResumeFileUrl = '';
  selectedResumeHasFile = false;
  isLoadingSelectedDetails = false;

  // Fast lookup maps to avoid repeated array scanning when switching selected cards.
  private groupsById: Record<string, ResumeGroupWithResumes> = {};
  private reviewsByResumeId: Record<string, ResumeReview[]> = {};
  // Tracks in-flight review requests so we never request the same resume twice concurrently.
  private loadingResumeIds = new Set<string>();
  private authUserSubscription: Subscription | null = null;
  private lastLoadedUserId: number | null = null;
  private pendingReloadUserId: number | null = null;

  private handleAuthUserAvailability(user: SessionUser | null) {
    if (!user) {
      return;
    }

    if (this.isLoadingResumes) {
      this.pendingReloadUserId = user.user_id;
      return;
    }

    const shouldReloadForUser = user.user_id !== this.lastLoadedUserId;
    const shouldRecoverFromEmptyInitialState = this.hasLoadedResumes && this.resumes.length === 0;

    if (shouldReloadForUser || shouldRecoverFromEmptyInitialState) {
      this.loadDashboardData(user.user_id);
    }
  }

  get hasResumes() {
    return this.resumes.length > 0;
  }

  get hasAggregatedFeedback() {
    return Boolean(this.selectedAggregatedFeedback.trim());
  }

  get shouldShowFallbackFeedbackThemes() {
    return !this.hasAggregatedFeedback && !this.isLoadingSelectedDetails && this.selectedReviewCount > 0;
  }

  get shouldShowFeedbackEmptyState() {
    return !this.hasAggregatedFeedback && !this.isLoadingSelectedDetails && this.selectedReviewCount === 0;
  }

  private loadDashboardData(forUserId?: number) {
    this.isLoadingResumes = true;
    this.hasLoadedResumes = false;
    this.loadError = '';

    // Initial page load fetches only groups + versions (fast path).
    // Review-heavy data is fetched lazily after a card is selected.
    this.http
      .get<{ groups: ResumeGroup[] }>(`${this.apiUrl}/resume-groups`, { withCredentials: true })
      .pipe(
        // A short retry smooths over occasional first-navigation session timing races.
        retry({ count: 1, delay: 300 }),
        switchMap((response) => {
          const groups = response.groups ?? [];

          if (groups.length === 0) {
            return of([] as ResumeGroupWithResumes[]);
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
              details.filter((group): group is ResumeGroupWithResumes => Boolean(group))
            )
          );
        }),
        catchError((error) => {
          this.loadError = error?.error?.error || 'Failed to load dashboard resumes.';
          return of([] as ResumeGroupWithResumes[]);
        })
      )
      .subscribe((details) => {
        // Build lookup tables once so subsequent UI interactions stay cheap.
        this.groupsById = details.reduce<Record<string, ResumeGroupWithResumes>>((acc, group) => {
          acc[group.group_id] = group;
          return acc;
        }, {});

        this.reviewsByResumeId = {};

        this.resumes = details
          .map((group) => {
            const sortedVersions = [...(group.resumes ?? [])].sort((a, b) => b.version - a.version);
            const latestVersion = sortedVersions[0];

            if (!latestVersion) {
              return null;
            }

            const latestReviews = this.reviewsByResumeId[latestVersion.resume_id] ?? [];
            const hasLoadedReviews = this.reviewsByResumeId[latestVersion.resume_id] !== undefined;

            return {
              groupId: group.group_id,
              latestResumeId: latestVersion.resume_id,
              resumeTitle: group.resume_title,
              jobTitle: group.job_title,
              fileUrl: this.resolveResumeFileUrl(latestVersion.file_url),
              passRate: latestVersion.aggregated_score ?? 0,
              reviews: hasLoadedReviews ? latestReviews.length : null,
              versions: sortedVersions.length,
              selected: false
            };
          })
          .filter((card): card is DashboardResumeCard => Boolean(card));

        if (this.resumes.length > 0) {
          this.resumes[0].selected = true;
          this.selectResume(this.resumes[0]);
        } else {
          this.selectedResumeTitle = '';
          this.selectedJobTitle = '';
          this.selectedGroupId = '';
          this.selectedUploadDate = '';
          this.selectedAggregatedFeedback = '';
          this.selectedReviewCount = 0;
          this.selectedPassRate = 0;
          this.selectedKeepCount = 0;
          this.selectedTrashCount = 0;
          this.selectedResumeId = '';
          this.selectedResumeFileUrl = '';
          this.selectedResumeHasFile = false;
          this.versionHistory = [];
          this.recentFeedback = [];
          this.feedbackThemes = [];
        }

        if (forUserId !== undefined) {
          this.lastLoadedUserId = forUserId;
        }

        this.isLoadingResumes = false;
        this.hasLoadedResumes = true;

        // If auth changed while a load was in flight, execute one queued reload.
        if (
          this.pendingReloadUserId !== null &&
          this.pendingReloadUserId !== this.lastLoadedUserId
        ) {
          const queuedUserId = this.pendingReloadUserId;
          this.pendingReloadUserId = null;
          this.loadDashboardData(queuedUserId);
        }
      });
  }

  selectResume(card: DashboardResumeCard) {
    // Keep one selected card at a time for consistent detail panels.
    this.resumes = this.resumes.map((item) => ({
      ...item,
      selected: item.latestResumeId === card.latestResumeId
    }));

    const group = this.groupsById[card.groupId];
    const latestResume = (group?.resumes ?? []).find(
      (resume) => resume.resume_id === card.latestResumeId
    );
    this.selectedResumeId = card.latestResumeId;
    this.selectedGroupId = card.groupId;
    this.selectedResumeFileUrl = card.fileUrl;
    this.selectedResumeHasFile = Boolean(card.fileUrl);
    this.selectedResumeTitle = card.resumeTitle;
    this.selectedJobTitle = card.jobTitle;
    this.selectedUploadDate = latestResume?.upload_date ? this.formatDate(latestResume.upload_date) : '';
    this.selectedAggregatedFeedback = latestResume?.aggregated_feedback?.trim() ?? '';
    this.selectedPassRate = card.passRate;

    // Show whatever we already have immediately, then hydrate missing review data in background.
    this.applySelectedResumeDetails(card, group);
    this.ensureGroupReviewsLoaded(group, card.latestResumeId);
  }

  private applySelectedResumeDetails(card: DashboardResumeCard, group: ResumeGroupWithResumes | undefined) {
    // Review details may be temporarily empty until lazy loading completes.
    const latestReviews = this.reviewsByResumeId[card.latestResumeId] ?? [];
    this.selectedReviewCount = latestReviews.length;
    this.selectedKeepCount = latestReviews.filter((review) => review.verdict === 'pass').length;
    this.selectedTrashCount = latestReviews.filter((review) => review.verdict === 'fail').length;

    const sortedVersions = [...(group?.resumes ?? [])].sort((a, b) => b.version - a.version);
    this.versionHistory = sortedVersions.map((version) => ({
      version: `V${version.version}`,
      resumeId: version.resume_id,
      fileUrl: this.resolveResumeFileUrl(version.file_url),
      aggregatedFeedback: version.aggregated_feedback?.trim() ?? '',
      reviews: (this.reviewsByResumeId[version.resume_id] ?? []).length,
      date: this.formatDate(version.upload_date),
      score: version.aggregated_score ?? 0
    }));

    this.recentFeedback = [...latestReviews]
      .sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .slice(0, 5)
      .map((review) => ({
        name: `Reviewer ${review.reviewer_id}`,
        role: 'Reviewer',
        time: this.formatRelativeTime(review.created_at),
        verdict: review.verdict === 'pass' ? 'Keep' : 'Trash',
        positives:
          review.verdict === 'pass'
            ? [review.feedback?.trim() || 'Marked as keep by reviewer.']
            : [],
        negatives:
          review.verdict === 'fail'
            ? [review.feedback?.trim() || 'Marked as trash by reviewer.']
            : []
      }));

    this.feedbackThemes = this.buildFeedbackThemes(latestReviews);
  }

  private ensureGroupReviewsLoaded(
    group: ResumeGroupWithResumes | undefined,
    selectedResumeId: string
  ) {
    const resumes = group?.resumes ?? [];
    // Only fetch reviews that are missing from cache and not already in flight.
    const missingResumes = resumes.filter(
      (resume) =>
        this.reviewsByResumeId[resume.resume_id] === undefined &&
        !this.loadingResumeIds.has(resume.resume_id)
    );

    if (missingResumes.length === 0) {
      return;
    }

    this.isLoadingSelectedDetails = true;
    for (const resume of missingResumes) {
      this.loadingResumeIds.add(resume.resume_id);
    }

    const reviewRequests = missingResumes.map((resume) =>
      this.http
        .get<{ reviews: ResumeReview[] }>(`${this.apiUrl}/resumes/${resume.resume_id}/reviews`, {
          withCredentials: true
        })
        .pipe(
          map((payload) => ({
            resumeId: resume.resume_id,
            reviews: payload.reviews ?? []
          })),
          catchError(() => of({ resumeId: resume.resume_id, reviews: [] as ResumeReview[] }))
        )
    );

    forkJoin(reviewRequests).subscribe((responses) => {
      // Store loaded reviews in cache so future card switches are instant.
      for (const item of responses) {
        this.reviewsByResumeId[item.resumeId] = item.reviews;
        this.loadingResumeIds.delete(item.resumeId);
      }

      // Backfill card-level review counts now that data is available.
      this.resumes = this.resumes.map((item) => ({
        ...item,
        reviews:
          this.reviewsByResumeId[item.latestResumeId] !== undefined
            ? (this.reviewsByResumeId[item.latestResumeId] ?? []).length
            : null
      }));

      // Recompute right-side panels for the currently selected card with fresh review data.
      const selectedCard = this.resumes.find((item) => item.latestResumeId === selectedResumeId);
      if (selectedCard) {
        this.applySelectedResumeDetails(selectedCard, this.groupsById[selectedCard.groupId]);
      }

      this.isLoadingSelectedDetails = false;
    });
  }

  viewSelectedResume() {
    if (!this.selectedResumeFileUrl) {
      return;
    }

    window.open(this.selectedResumeFileUrl, '_blank', 'noopener,noreferrer');
  }

  openVersionResume(version: VersionHistoryItem) {
    this.selectedResumeId = version.resumeId;
    this.selectedResumeFileUrl = version.fileUrl;
    this.selectedResumeHasFile = Boolean(version.fileUrl);
    this.selectedUploadDate = version.date;
    this.selectedPassRate = version.score;
    this.selectedAggregatedFeedback = version.aggregatedFeedback;

    const reviews = this.reviewsByResumeId[version.resumeId] ?? [];
    this.selectedReviewCount = reviews.length;
    this.selectedKeepCount = reviews.filter((review) => review.verdict === 'pass').length;
    this.selectedTrashCount = reviews.filter((review) => review.verdict === 'fail').length;

    this.recentFeedback = [...reviews]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5)
      .map((review) => ({
        name: `Reviewer ${review.reviewer_id}`,
        role: 'Reviewer',
        time: this.formatRelativeTime(review.created_at),
        verdict: review.verdict === 'pass' ? 'Keep' : 'Trash',
        positives:
          review.verdict === 'pass'
            ? [review.feedback?.trim() || 'Marked as keep by reviewer.']
            : [],
        negatives:
          review.verdict === 'fail'
            ? [review.feedback?.trim() || 'Marked as trash by reviewer.']
            : []
      }));

    this.feedbackThemes = this.buildFeedbackThemes(reviews);

    if (version.fileUrl) {
      window.open(version.fileUrl, '_blank', 'noopener,noreferrer');
    }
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

  private formatDate(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toISOString().slice(0, 10);
  }

  private formatRelativeTime(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Recently';
    }

    const elapsedMs = Date.now() - date.getTime();
    const elapsedMinutes = Math.max(1, Math.floor(elapsedMs / (1000 * 60)));

    if (elapsedMinutes < 60) {
      return `${elapsedMinutes} minute${elapsedMinutes === 1 ? '' : 's'} ago`;
    }

    const elapsedHours = Math.floor(elapsedMinutes / 60);
    if (elapsedHours < 24) {
      return `${elapsedHours} hour${elapsedHours === 1 ? '' : 's'} ago`;
    }

    const elapsedDays = Math.floor(elapsedHours / 24);
    return `${elapsedDays} day${elapsedDays === 1 ? '' : 's'} ago`;
  }

  startUpload() {
    this.router.navigate(['/upload']);
  }

  uploadNewVersion() {
    if (!this.selectedGroupId) {
      this.startUpload();
      return;
    }

    this.router.navigate(['/upload'], {
      queryParams: {
        groupId: this.selectedGroupId,
        resumeTitle: this.selectedResumeTitle,
        jobTitle: this.selectedJobTitle
      }
    });
  }

  feedbackThemes: FeedbackTheme[] = [];

  // Populated from backend group versions and review counts.
  versionHistory: VersionHistoryItem[] = [];

  // Populated from backend reviews for selected resume.
  recentFeedback: RecentFeedbackItem[] = [];

  private buildFeedbackThemes(reviews: ResumeReview[]): FeedbackTheme[] {
    // Keep a stable empty state until we have at least one review.
    if (reviews.length === 0) {
      return [
        { label: 'Positive Signals', value: 0, positive: true },
        { label: 'Negative Signals', value: 0, positive: false }
      ];
    }

    const normalizedFeedback = reviews.map((review) => ({
      verdict: review.verdict,
      text: (review.feedback || '').toLowerCase()
    }));

    const buckets = [
      {
        label: 'Impact and Metrics',
        positive: true,
        keywords: ['metric', 'impact', 'result', 'improv', 'achiev', '%']
      },
      {
        label: 'Clarity and Readability',
        positive: true,
        keywords: ['clear', 'readable', 'clean', 'scan', 'structure']
      },
      {
        label: 'Layout Density',
        positive: false,
        keywords: ['dense', 'clutter', 'wall of text', 'overwhelm', 'too much text']
      },
      {
        label: 'Formatting Issues',
        positive: false,
        keywords: ['format', 'spacing', 'font', 'alignment', 'typo', 'grammar']
      }
    ];

    const themeCounts = buckets.map((bucket) => {
      const matches = normalizedFeedback.filter((entry) =>
        bucket.keywords.some((keyword) => entry.text.includes(keyword))
      ).length;

      return {
        label: bucket.label,
        positive: bucket.positive,
        count: matches
      };
    });

    const reviewsWithFeedback = normalizedFeedback.filter((entry) => entry.text.trim().length > 0).length;
    const denominator = reviewsWithFeedback || reviews.length;

    // Convert counts to percentages for the progress bars.
    let themes = themeCounts
      .map((theme) => ({
        label: theme.label,
        positive: theme.positive,
        value: Math.round((theme.count / denominator) * 100)
      }))
      .filter((theme) => theme.value > 0);

    // If keyword matching finds nothing, fall back to verdict split so section still stays informative.
    if (themes.length === 0) {
      const keepCount = reviews.filter((review) => review.verdict === 'pass').length;
      const trashCount = reviews.length - keepCount;

      themes = [
        {
          label: 'Positive Signals',
          value: Math.round((keepCount / reviews.length) * 100),
          positive: true
        },
        {
          label: 'Negative Signals',
          value: Math.round((trashCount / reviews.length) * 100),
          positive: false
        }
      ];
    }

    return themes.sort((a, b) => b.value - a.value).slice(0, 4);
  }
}
