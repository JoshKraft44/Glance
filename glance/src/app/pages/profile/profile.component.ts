import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { API_BASE_URL, resolvePublicPath } from '../../shared/api';
import { COUNTRIES } from '../../shared/countries';
import { RecruiterService, RecruiterVerification } from '../../services/recruiter.service';
import { AuthService, UpdateProfilePayload } from '../../services/auth.service';

interface ProfileSessionUser {
  user_id: string;
  email: string;
  user_type: string;
  reputation: number;
  created_at: string;
  display_name: string | null;
  role_title: string | null;
  country: string | null;
}

interface AuthMeResponse {
  user: ProfileSessionUser | null;
}

interface UserStatsResponse {
  reviewsGiven: number;
  resumesUploaded: number;
  awardsEarned: number;
  reputation: number;
  reputationTitle: string;
  avgPassRate: number | null;
  avgReviewTime: number;
  reviewsThisWeek: number;
  helpfulVotes: number;
  peopleHelped: number;
  feedbackQuality: number;
  currentStreak: number;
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

interface UploadedResumeVersion {
  resumeId: string;
  version: number;
  aggregatedScore: number;
  uploadDate: string;
  fileUrl: string;
}

interface UploadedResumeGroup {
  groupId: string;
  resumeTitle: string;
  jobTitle: string;
  industry: string | null;
  latestScore: number;
  versionCount: number;
  latestUploadDate: string;
  latestFileUrl: string;
  versions: UploadedResumeVersion[];
  expanded: boolean;
}

interface ProfileBadge {
  name: string;
  icon: string;
  earned: boolean;
  highlight: boolean;
  description: string;
}

interface ProfileLevel {
  currentLevel: number;
  levelTitle: string;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  private readonly apiUrl = API_BASE_URL;

  verification: RecruiterVerification | null = null;
  verificationLoading = false;
  verificationSubmitting = false;
  verificationError = '';
  verificationSuccess = '';
  verifyForm = { company: '', jobTitle: '', linkedinUrl: '' };

  private authUser: ProfileSessionUser | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private recruiterService: RecruiterService,
    private authService: AuthService
  ) {}

  hasUploadedResume = false;
  uploadedResumeGroups: UploadedResumeGroup[] = [];
  isLoadingUploads = false;
  uploadsError = '';

  toggleVersions(group: UploadedResumeGroup) {
    group.expanded = !group.expanded;
  }

  showActivityModal = false;

  get previewActivity() {
    return this.recentActivity.slice(0, 3);
  }

  isEditing = false;
  isSavingProfile = false;
  saveProfileError = '';
  tempUserName = '';
  tempCurrentRole = '';
  tempCountry = '';
  countrySearch = '';
  showCountryDropdown = false;

  readonly allCountries = COUNTRIES;

  get filteredCountries(): string[] {
    const q = this.countrySearch.toLowerCase();
    return q ? this.allCountries.filter(c => c.toLowerCase().includes(q)) : this.allCountries;
  }

  selectCountry(c: string) {
    this.tempCountry = c;
    this.countrySearch = c;
    this.showCountryDropdown = false;
  }

  onCountryBlur() {
    setTimeout(() => { this.showCountryDropdown = false; }, 150);
  }

  userCurrentRole = '';
  userCountry = '';

  stats = {
    reputationScore: 0,
    totalReviews: 0,
    currentStreak: '0 days',
    helpfulVotes: 0
  };

  performance = {
    keepRate: 0,
    avgReviewTime: 0,
    reviewsThisWeek: 0,
    feedbackQuality: 0
  };

  badges: ProfileBadge[] = [];
  recentActivity: Array<{ title: string; date: string; verdict: 'Keep' | 'Trash' }> = [];

  userName = 'User';
  userBio = 'Signed in user';

  impact = {
    resumesReviewed: 0,
    helpfulFeedback: 0,
    peopleHelped: 0
  };

  level: ProfileLevel = {
    currentLevel: 1,
    levelTitle: 'Newcomer'
  };

  get hasReviewHistory() {
    return this.stats.totalReviews > 0;
  }

  get isStandardUser() {
    return this.authUser?.user_type === 'standard';
  }

  ngOnInit() {
    this.loadProfileData();
    this.loadUploadedResumes();
    this.loadVerification();
  }

  startEditing() {
    this.isEditing = true;
    this.saveProfileError = '';
    this.tempUserName = this.userName;
    this.tempCurrentRole = this.userCurrentRole;
    this.tempCountry = this.userCountry;
    this.countrySearch = this.userCountry;
  }

  saveChanges() {
    this.isSavingProfile = true;
    this.saveProfileError = '';

    const payload: UpdateProfilePayload = {
      displayName: this.tempUserName.trim() || undefined,
      currentRole: this.tempCurrentRole.trim() || undefined,
      country: this.tempCountry.trim() || undefined
    };

    this.authService.updateProfile(payload).subscribe({
      next: () => {
        this.userName = this.tempUserName.trim() || this.userName;
        this.userCurrentRole = this.tempCurrentRole.trim();
        this.userCountry = this.tempCountry.trim();
        this.isSavingProfile = false;
        this.isEditing = false;
      },
      error: () => {
        this.saveProfileError = 'Failed to save changes. Please try again.';
        this.isSavingProfile = false;
      }
    });
  }

  cancelEditing() {
    this.isEditing = false;
    this.saveProfileError = '';
  }

  goToReview() {
    this.router.navigate(['/review']);
  }

  logout() {
    if (!confirm('Are you sure you want to log out?')) return;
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

  loadVerification() {
    this.verificationLoading = true;
    this.recruiterService.getMyVerification().subscribe({
      next: (verification) => {
        this.verification = verification;
        this.verificationLoading = false;
      },
      error: (err) => {
        if (err.status !== 404) {
          this.verificationError = 'Failed to load verification status.';
        }
        this.verificationLoading = false;
      }
    });
  }

  submitVerification() {
    if (!this.verifyForm.company || !this.verifyForm.jobTitle) {
      return;
    }

    this.verificationSubmitting = true;
    this.verificationError = '';
    this.verificationSuccess = '';

    this.recruiterService.submitVerification({
      company: this.verifyForm.company,
      jobTitle: this.verifyForm.jobTitle,
      linkedinUrl: this.verifyForm.linkedinUrl || undefined
    }).subscribe({
      next: (verification) => {
        this.verification = verification;
        this.verificationSuccess = 'Request submitted! An admin will review it shortly.';
        this.verificationSubmitting = false;
      },
      error: (err) => {
        this.verificationError = err?.error?.error || 'Failed to submit request.';
        this.verificationSubmitting = false;
      }
    });
  }

  private loadProfileData() {
    forkJoin({
      me: this.http
        .get<AuthMeResponse>(`${this.apiUrl}/auth/me`, { withCredentials: true })
        .pipe(catchError(() => of({ user: null }))),
      stats: this.http
        .get<UserStatsResponse>(`${this.apiUrl}/users/me/stats`, { withCredentials: true })
        .pipe(catchError(() => of(null))),
      awards: this.http
        .get<UserAwardsResponse>(`${this.apiUrl}/users/me/awards`, { withCredentials: true })
        .pipe(catchError(() => of({ awards: [] }))),
      activity: this.http
        .get<{ activity: Array<{ title: string; date: string; verdict: 'Keep' | 'Trash' }> }>(`${this.apiUrl}/users/me/activity`, { withCredentials: true })
        .pipe(catchError(() => of({ activity: [] })))
    }).subscribe(({ me, stats, awards, activity }) => {
      this.authUser = me.user;
      this.applyIdentity(stats);
      this.applyStats(stats);
      this.applyAwards(awards.awards ?? []);
      this.recentActivity = activity.activity ?? [];
    });
  }

  private applyIdentity(stats: UserStatsResponse | null) {
    const email = this.authUser?.email ?? '';
    const userType = this.authUser?.user_type ?? 'standard';
    const fallbackName = email ? email.split('@')[0] : 'User';

    this.userName = this.authUser?.display_name ||
      fallbackName.replace(/[._-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

    this.userCurrentRole = this.authUser?.role_title ?? '';
    this.userCountry = this.authUser?.country ?? '';

    this.userBio = `${this.toTitleCase(userType)} reviewer - ${stats?.reputationTitle ?? 'Newcomer'}`;
  }

  private applyStats(stats: UserStatsResponse | null) {
    const reviewsGiven = stats?.reviewsGiven ?? 0;
    const reputation = stats?.reputation ?? 0;
    const level = this.getLevelFromReputation(reputation);
    const streak = stats?.currentStreak ?? 0;

    this.stats.reputationScore = reputation;
    this.stats.totalReviews = reviewsGiven;
    this.stats.currentStreak = streak === 1 ? '1 day' : `${streak} days`;
    this.stats.helpfulVotes = stats?.helpfulVotes ?? 0;

    this.performance.keepRate = Math.round(stats?.avgPassRate ?? 0);
    this.performance.avgReviewTime = Math.round(stats?.avgReviewTime ?? 0);
    this.performance.reviewsThisWeek = stats?.reviewsThisWeek ?? 0;
    this.performance.feedbackQuality = Math.round(stats?.feedbackQuality ?? 0);

    this.impact.resumesReviewed = reviewsGiven;
    this.impact.helpfulFeedback = stats?.helpfulVotes ?? 0;
    this.impact.peopleHelped = stats?.peopleHelped ?? 0;

    this.level = {
      currentLevel: level.currentLevel,
      levelTitle: stats?.reputationTitle ?? level.levelTitle
    };
  }

  private applyAwards(awards: AwardItem[]) {
    const iconByType: Record<string, string> = {
      screener: '\u{1F3AF}',
      applicant: '\u{1F4DD}',
      pass_rate: '\u{1F4C8}',
      streak: '\u{1F525}',
      quality: '\u{2B50}',
      recruiter: '\u{1F4BC}',
      hidden: '\u{1F3C5}'
    };

    const descriptionByName: Record<string, string> = {
      'First Glance':       'Awarded on completion of your very first review. A sign the review loop is working.',
      'Quick Study':        "Reviewed 10 resumes. You're forming opinions — the system is starting to learn your behaviour.",
      'Sharp Eye':          "A meaningful commitment. You've seen enough variety that your feedback carries real signal.",
      'Seasoned Screener':  "100 resumes reviewed. You've developed consistent screening patterns — a strong trust signal.",
      'Talent Scout':       '500 resumes reviewed. A power user — prioritised in the matching queue.',
      'Executive Screener': '1,000 resumes reviewed. A platform pillar. Your feedback carries the highest non-recruiter weight.',
      'First Draft':        'Awarded on your first resume upload. The review loop is open — start collecting feedback.',
      'Reviser':            "You've uploaded 3 versions of the same resume. Iteration is the point of Glance.",
      'In the Running':     "5 total resumes uploaded. You're testing multiple resumes across different roles.",
      'Serial Reviser':     '10 versions of a single resume. An exceptional commitment to improvement.',
      'Portfolio Builder':  "10 total resumes uploaded. You're targeting multiple industries with a broad portfolio.",
      'Always Improving':   'A revised resume achieved a higher pass rate than its predecessor. The feedback loop is working.',
      'First Pass':         'More than half of screeners kept this resume with 10+ reviews. A solid baseline result.',
      'Turning Heads':      '75%+ keep rate with 15+ reviews. Three quarters of screeners were impressed.',
      'Hired Energy':       '90%+ keep rate with 20+ reviews. Near-exceptional performance — only 1 in 10 would trash this.',
      'Flawless':           '100% keep rate with 20+ reviews. A perfect score. Extremely rare.',
      'Verified Pro':       'Recruiter role confirmed. Unlocks higher reputation weighting and access to aggregate dashboards.',
      'Industry Standard':  '200+ reviews as a verified recruiter. Your feedback carries the highest available weight in aggregate scoring.',
      'On a Roll':          '7 consecutive days of reviews. The review habit is forming.',
      'Reliable':           '30 active review days in a single month. Consistent, regular participation.',
      'Veteran':            'Active on Glance for 6 months. A long-term contributor to the platform.',
      'Lifer':              "Active on Glance for 12 months. You've lived through the platform's evolution.",
      'Constructive':       "10 feedback upvotes from applicants. You're writing something worth reading.",
      'Mentor':             "50 upvoted feedback instances. You're effectively acting as a coach to applicants.",
      'The Oracle':         'Your verdicts consistently align with verified recruiter consensus. The strongest quality signal in the system.',
      'Ruthless':           'Trashed 10 resumes in a row. You have high standards.',
      'Soft Touch':         'Kept 10 resumes in a row. You see the best in every candidate.',
      'First Blood':        'First reviewer of a brand new resume. You picked up a fresh one before anyone else.',
      'Decisive':           "Average decision time under 3 seconds with 20+ reviews. You don't hesitate.",
      'Night Owl':          'Submitted a review between midnight and 5am. The hustle never sleeps.',
    };

    this.badges = awards.map((award) => ({
      name: award.award_name,
      icon: iconByType[award.award_type] || '\u{1F3C5}',
      earned: true,
      highlight: true,
      description: descriptionByName[award.award_name] || ''
    }));
  }

  private toTitleCase(value: string) {
    return value
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  private getLevelFromReputation(reputation: number): ProfileLevel {
    if (reputation >= 2000) {
      return { currentLevel: 6, levelTitle: 'Master Screener' };
    }

    if (reputation >= 1000) {
      return { currentLevel: 5, levelTitle: 'Senior Screener' };
    }

    if (reputation >= 600) {
      return { currentLevel: 4, levelTitle: 'Industry Insight' };
    }

    if (reputation >= 300) {
      return { currentLevel: 3, levelTitle: 'Well Respected' };
    }

    if (reputation >= 100) {
      return { currentLevel: 2, levelTitle: 'Trusted Voice' };
    }

    return { currentLevel: 1, levelTitle: 'Newcomer' };
  }

  private resolveResumeFileUrl(fileUrl: string): string {
    return resolvePublicPath(fileUrl);
  }

  private loadUploadedResumes() {
    this.isLoadingUploads = true;
    this.uploadsError = '';

    this.http
      .get<{ groups: ResumeGroup[] }>(`${this.apiUrl}/resume-groups`, { withCredentials: true })
      .pipe(
        switchMap((response) => {
          const groups = response.groups ?? [];

          if (groups.length === 0) {
            return of([] as UploadedResumeGroup[]);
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
                .map((group) => {
                  const sorted = [...(group.resumes ?? [])].sort((a, b) => b.version - a.version);
                  const latest = sorted[0];
                  return {
                    groupId: group.group_id,
                    resumeTitle: group.resume_title,
                    jobTitle: group.job_title,
                    industry: (group as any).industry ?? null,
                    latestScore: latest?.aggregated_score ?? 0,
                    versionCount: sorted.length,
                    latestUploadDate: latest?.upload_date ?? '',
                    latestFileUrl: latest ? this.resolveResumeFileUrl(latest.file_url) : '',
                    versions: sorted.map((r) => ({
                      resumeId: r.resume_id,
                      version: r.version,
                      aggregatedScore: r.aggregated_score,
                      uploadDate: r.upload_date,
                      fileUrl: this.resolveResumeFileUrl(r.file_url)
                    })),
                    expanded: false
                  } as UploadedResumeGroup;
                })
                .sort((a, b) => new Date(b.latestUploadDate).getTime() - new Date(a.latestUploadDate).getTime())
            )
          );
        }),
        catchError((error) => {
          this.uploadsError = error?.error?.error || 'Failed to load uploaded resumes.';
          return of([] as UploadedResumeGroup[]);
        })
      )
      .subscribe((groups) => {
        this.uploadedResumeGroups = groups;
        this.hasUploadedResume = groups.length > 0;
        this.isLoadingUploads = false;
      });
  }
}
