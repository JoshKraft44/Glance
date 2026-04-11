import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { API_BASE_URL, resolvePublicPath } from '../../shared/api';

interface RecruiterTrends {
  overall: { total_reviews: string; overall_pass_rate: string };
  byJobTitle: { job_title: string; total_reviews: string; pass_rate: string }[];
  byReviewerType: { user_type: string; total_reviews: string; pass_rate: string }[];
}

interface BrowseResume {
  resume_id: string;
  group_id: string;
  job_title: string;
  industry: string | null;
  aggregated_score: number;
  version: number;
  file_url: string;
  upload_date: string;
  review_count: number;
  shortlisted?: boolean;
}

interface ShortlistItem {
  shortlist_id: string;
  resume_id: string;
  notes: string | null;
  created_at: string;
  job_title: string;
  industry: string | null;
  aggregated_score: number;
  version: number;
  file_url: string;
  review_count: number;
  editingNotes?: boolean;
  draftNotes?: string;
  saving?: boolean;
}

@Component({
  selector: 'app-recruitment',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './recruitment.component.html',
  styleUrls: ['./recruitment.component.css']
})
export class RecruitmentComponent implements OnInit {
  private readonly apiUrl = API_BASE_URL;

  activeTab: 'trends' | 'browse' | 'shortlist' = 'trends';

  // Trends
  trends: RecruiterTrends | null = null;
  trendsLoading = true;
  trendsError = '';

  // Browse
  browseResumes: BrowseResume[] = [];
  browseLoading = false;
  browseError = '';
  browseFilters = {
    industry: '',
    jobTitle: '',
    minScore: '',
    sort: 'score'
  };
  shortlistedIds = new Set<string>();
  shortlistingId: string | null = null;

  // Shortlist
  shortlist: ShortlistItem[] = [];
  shortlistLoading = false;
  shortlistError = '';
  removingId: string | null = null;

  readonly industries = [
    'Technology', 'Finance', 'Healthcare', 'Marketing', 'Engineering',
    'Sales', 'Legal', 'Education', 'Design', 'Operations', 'Consulting', 'Other'
  ];

  readonly minScoreOptions = [
    { label: 'Any score', value: '' },
    { label: '50%+', value: '50' },
    { label: '60%+', value: '60' },
    { label: '70%+', value: '70' },
    { label: '80%+', value: '80' },
    { label: '90%+', value: '90' }
  ];

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.loadTrends();
  }

  setTab(tab: 'trends' | 'browse' | 'shortlist') {
    this.activeTab = tab;
    if (tab === 'browse' && this.browseResumes.length === 0 && !this.browseLoading) {
      this.loadBrowse();
    }
    if (tab === 'shortlist' && this.shortlist.length === 0 && !this.shortlistLoading) {
      this.loadShortlist();
    }
  }

  private loadTrends() {
    this.trendsLoading = true;
    this.http
      .get<RecruiterTrends>(`${this.apiUrl}/recruiter/trends`, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe((data) => {
        this.trends = data;
        if (!data) this.trendsError = 'Failed to load market trends.';
        this.trendsLoading = false;
      });
  }

  loadBrowse() {
    this.browseLoading = true;
    this.browseError = '';

    const params: Record<string, string> = { sort: this.browseFilters.sort };
    if (this.browseFilters.industry) params['industry'] = this.browseFilters.industry;
    if (this.browseFilters.jobTitle.trim()) params['jobTitle'] = this.browseFilters.jobTitle.trim();
    if (this.browseFilters.minScore) params['minScore'] = this.browseFilters.minScore;

    const qs = new URLSearchParams(params).toString();

    this.http
      .get<{ resumes: BrowseResume[] }>(`${this.apiUrl}/recruiter/browse?${qs}`, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe((data) => {
        if (!data) {
          this.browseError = 'Failed to load resumes.';
          this.browseLoading = false;
          return;
        }
        this.browseResumes = data.resumes.map((r) => ({
          ...r,
          file_url: resolvePublicPath(r.file_url),
          shortlisted: this.shortlistedIds.has(r.resume_id)
        }));
        this.browseLoading = false;
      });
  }

  resetFilters() {
    this.browseFilters = { industry: '', jobTitle: '', minScore: '', sort: 'score' };
    this.loadBrowse();
  }

  toggleShortlist(resume: BrowseResume) {
    if (this.shortlistingId === resume.resume_id) return;
    this.shortlistingId = resume.resume_id;

    if (resume.shortlisted) {
      this.http
        .delete(`${this.apiUrl}/recruiter/shortlist/${resume.resume_id}`, { withCredentials: true })
        .pipe(catchError(() => of(null)))
        .subscribe(() => {
          resume.shortlisted = false;
          this.shortlistedIds.delete(resume.resume_id);
          this.shortlistingId = null;
          this.shortlist = this.shortlist.filter((s) => s.resume_id !== resume.resume_id);
        });
    } else {
      this.http
        .post<ShortlistItem>(
          `${this.apiUrl}/recruiter/shortlist`,
          { resumeId: resume.resume_id },
          { withCredentials: true }
        )
        .pipe(catchError(() => of(null)))
        .subscribe((item) => {
          resume.shortlisted = true;
          this.shortlistedIds.add(resume.resume_id);
          this.shortlistingId = null;
          if (item) {
            const fullItem: ShortlistItem = {
              ...item,
              job_title: resume.job_title,
              industry: resume.industry,
              aggregated_score: resume.aggregated_score,
              version: resume.version,
              file_url: resume.file_url,
              review_count: resume.review_count
            };
            this.shortlist.unshift(fullItem);
          }
        });
    }
  }

  private loadShortlist() {
    this.shortlistLoading = true;
    this.shortlistError = '';

    this.http
      .get<{ items: ShortlistItem[] }>(`${this.apiUrl}/recruiter/shortlist`, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe((data) => {
        if (!data) {
          this.shortlistError = 'Failed to load shortlist.';
          this.shortlistLoading = false;
          return;
        }
        this.shortlist = data.items.map((item) => ({
          ...item,
          file_url: resolvePublicPath(item.file_url)
        }));
        this.shortlistedIds = new Set(this.shortlist.map((s) => s.resume_id));
        this.browseResumes.forEach((r) => {
          r.shortlisted = this.shortlistedIds.has(r.resume_id);
        });
        this.shortlistLoading = false;
      });
  }

  startEditNotes(item: ShortlistItem) {
    item.editingNotes = true;
    item.draftNotes = item.notes ?? '';
  }

  cancelEditNotes(item: ShortlistItem) {
    item.editingNotes = false;
    item.draftNotes = undefined;
  }

  saveNotes(item: ShortlistItem) {
    item.saving = true;
    this.http
      .put<ShortlistItem>(
        `${this.apiUrl}/recruiter/shortlist/${item.resume_id}`,
        { notes: item.draftNotes },
        { withCredentials: true }
      )
      .pipe(catchError(() => of(null)))
      .subscribe((updated) => {
        item.saving = false;
        item.editingNotes = false;
        if (updated) item.notes = updated.notes;
        item.draftNotes = undefined;
      });
  }

  removeFromShortlist(item: ShortlistItem) {
    if (this.removingId === item.resume_id) return;
    this.removingId = item.resume_id;

    this.http
      .delete(`${this.apiUrl}/recruiter/shortlist/${item.resume_id}`, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        this.shortlist = this.shortlist.filter((s) => s.resume_id !== item.resume_id);
        this.shortlistedIds.delete(item.resume_id);
        this.removingId = null;
        const browseCard = this.browseResumes.find((r) => r.resume_id === item.resume_id);
        if (browseCard) browseCard.shortlisted = false;
      });
  }

  passRateNum(value: string | number): number {
    return Number(value) || 0;
  }

  scoreClass(score: number): string {
    if (score >= 70) return 'score-high';
    if (score >= 50) return 'score-mid';
    return 'score-low';
  }
}
