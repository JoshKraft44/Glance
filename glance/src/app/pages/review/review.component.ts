import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AssignedResume, ReviewService } from '../../services/review.service';
import { FlagService } from '../../services/flag.service';
import { API_BASE_URL } from '../../shared/api';

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.css']
})
export class ReviewComponent implements OnInit, OnDestroy {
  private timerInterval: any;
  private prepInterval: any;
  private expireOverlayTimeout: any;
  private retryTimeout: any;
  private onlineHandler = () => this.onNetworkRestore();
  private offlineHandler = () => this.onNetworkLost();
  private keepCount = 0;
  readonly TIMER_START = 10;
  readonly PREP_COUNTDOWN_START = 3;

  isOffline = false;

  timeRemaining = this.TIMER_START;
  prepCountdownRemaining = this.PREP_COUNTDOWN_START;
  timerExpired = false;
  isPrepCountdownActive = false;

  hasAssignedResumes = true;

  reviewStats = {
    reviewsToday: 0,
    reputation: 0,
    keepRate: 0,
  };

  currentResume: AssignedResume | null = null;
  resumePreviewUrl: SafeResourceUrl | null = null;

  showFlagModal = false;
  flagReason = '';
  flagSubmitted = false;
  flagError = '';

  feedbackText = '';
  verdict: 'keep' | 'trash' | null = null;
  isSubmitting = false;
  submitError = '';
  loadError = '';

  readonly screeningTips = [
    '- Look at layout, formatting, and key info placement',
    "- Don't overthink - trust your gut reaction",
    '- Be honest in feedback - say what you truly believe',
    '- Ask yourself if you would hire this person. Why or why not?',
  ];

  constructor(
    private cdr: ChangeDetectorRef,
    private reviewService: ReviewService,
    private sanitizer: DomSanitizer,
    private flagService: FlagService,
    private http: HttpClient
  ) {}

  ngOnInit() {
    this.isOffline = !navigator.onLine;
    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);
    this.loadNextResume();
    this.http.get<{ reputation: number; reviewsGiven: number; avgPassRate: number | null; reviewsToday: number }>(
      `${API_BASE_URL}/users/me/stats`, { withCredentials: true }
    ).subscribe({
      next: (stats) => {
        this.reviewStats.reputation = stats.reputation ?? 0;
        this.reviewStats.reviewsToday = stats.reviewsToday ?? 0;
        this.keepCount = Math.round(((stats.avgPassRate ?? 0) / 100) * stats.reviewsGiven);
        const initialReviews = stats.reviewsGiven ?? 0;
        if (initialReviews > 0) {
          this.reviewStats.keepRate = Math.round((this.keepCount / initialReviews) * 100);
        }
        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy() {
    this.clearTimers();
    if (this.retryTimeout) clearTimeout(this.retryTimeout);
    window.removeEventListener('online', this.onlineHandler);
    window.removeEventListener('offline', this.offlineHandler);
  }

  private onNetworkLost() {
    this.isOffline = true;
    this.clearTimers();
    this.cdr.detectChanges();
  }

  private onNetworkRestore() {
    this.isOffline = false;
    this.loadError = '';
    this.cdr.detectChanges();
    // If we were showing an error or waiting, reload
    if (!this.currentResume) {
      this.loadNextResume();
    }
  }

  private startTimer() {
    this.clearExpireOverlayTimeout();
    this.timeRemaining = this.TIMER_START;
    this.timerExpired = false;
    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.clearReviewTimer();
        this.clearExpireOverlayTimeout();
        this.expireOverlayTimeout = setTimeout(() => {
          this.timerExpired = true;
          this.cdr.detectChanges();
        }, 500);
      }
      this.cdr.detectChanges();
    }, 1000);
  }

  private startPrepCountdown() {
    this.clearTimers();
    this.isPrepCountdownActive = true;
    this.prepCountdownRemaining = this.PREP_COUNTDOWN_START;
    this.timerExpired = false;
    this.timeRemaining = this.TIMER_START;

    this.prepInterval = setInterval(() => {
      this.prepCountdownRemaining--;

      if (this.prepCountdownRemaining <= 0) {
        this.prepCountdownRemaining = 0;
        this.isPrepCountdownActive = false;
        this.clearPrepCountdown();
        this.startTimer();
      }

      this.cdr.detectChanges();
    }, 1000);
  }

  private clearPrepCountdown() {
    if (this.prepInterval) {
      clearInterval(this.prepInterval);
      this.prepInterval = null;
    }
  }

  private clearReviewTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private clearExpireOverlayTimeout() {
    if (this.expireOverlayTimeout) {
      clearTimeout(this.expireOverlayTimeout);
      this.expireOverlayTimeout = null;
    }
  }

  private clearTimers() {
    this.clearPrepCountdown();
    this.clearReviewTimer();
    this.clearExpireOverlayTimeout();
  }

  selectVerdict(verdict: 'keep' | 'trash') {
    if (!this.currentResume || this.isSubmitting || this.isPrepCountdownActive) {
      return;
    }

    this.submitError = '';
    this.verdict = verdict;
    this.clearReviewTimer();
  }

  submitReview() {
    if (!this.currentResume || !this.verdict || this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;

    // Send the current assignment id; backend maps keep/trash to pass/fail.
    this.reviewService.submitReview({
      resumeId: this.currentResume.resumeId,
      verdict: this.verdict,
      feedback: this.feedbackText,
      reviewDuration: this.TIMER_START - this.timeRemaining,
    }).subscribe({
      next: (response) => {
        this.reviewStats.reviewsToday += 1;
        if (this.verdict === 'keep') {
          this.keepCount += 1;
        }
        this.reviewStats.keepRate = Math.round((this.keepCount / this.reviewStats.reviewsToday) * 100);
        if (response.updatedReputation !== null) {
          this.reviewStats.reputation = response.updatedReputation;
        }
        this.isSubmitting = false;
        this.loadNextResume();
      },
      error: (error) => {
        this.submitError = error?.error?.error || 'Failed to submit review. Please try again.';
        this.isSubmitting = false;
      }
    });
  }

  skipResume() {
    if (this.isSubmitting) {
      return;
    }

    this.clearTimers();
    this.verdict = null;
    this.feedbackText = '';
    this.resumePreviewUrl = null;
    this.loadNextResume();
  }

  private buildResumePreviewUrl(fileUrl: string): SafeResourceUrl | null {
    if (!fileUrl) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(`${fileUrl}#toolbar=0&navpanes=0`);
  }

  private loadNextResume() {
    this.loadError = '';
    this.submitError = '';
    this.reviewService.getNextResume().subscribe({
      next: (resume) => {
        this.hasAssignedResumes = true;
        this.currentResume = resume;
        this.resumePreviewUrl = this.buildResumePreviewUrl(resume.fileUrl);
        this.isSubmitting = false;
        this.verdict = null;
        this.feedbackText = '';
        this.startPrepCountdown();
      },
      error: (error) => {
        if (error?.status === 404) {
          this.hasAssignedResumes = false;
          this.currentResume = null;
          this.resumePreviewUrl = null;
          this.clearTimers();
          return;
        }
        this.currentResume = null;
        this.resumePreviewUrl = null;
        this.isSubmitting = false;
        this.clearTimers();
        if (this.isOffline) {
          this.loadError = 'You\'re offline. The review will resume automatically when your connection is restored.';
        } else {
          this.loadError = 'Connection lost. Retrying in 5 seconds...';
          this.retryTimeout = setTimeout(() => {
            if (!this.isOffline) this.loadNextResume();
          }, 5000);
        }
      }
    });
  }

  openFlagModal() {
    this.flagReason = '';
    this.flagSubmitted = false;
    this.flagError = '';
    this.showFlagModal = true;
  }

  closeFlagModal() {
    this.showFlagModal = false;
  }

  submitFlag() {
    if (!this.currentResume?.resumeId) return;
    this.flagService.submitFlag('resume', this.currentResume.resumeId, this.flagReason).subscribe({
      next: () => { this.flagSubmitted = true; },
      error: (err) => { this.flagError = err?.error?.error ?? 'Failed to submit report.'; }
    });
  }

  get timerColor(): string {
    if (this.isPrepCountdownActive) return 'text-slate-500';
    if (this.timerExpired) return 'text-red-500';
    if (this.timeRemaining <= 3) return 'text-red-500';
    if (this.timeRemaining <= 6) return 'text-amber-500';
    return 'text-cyan-600';
  }

  get timerLabel(): string {
    return this.isPrepCountdownActive ? 'Review starts in:' : 'Time Remaining:';
  }

  get timerDisplay(): string {
    return this.isPrepCountdownActive
      ? `${this.prepCountdownRemaining}s`
      : `${this.timeRemaining}s`;
  }

  get timerProgressPercent(): number {
    if (this.isPrepCountdownActive) {
      return (this.prepCountdownRemaining / this.PREP_COUNTDOWN_START) * 100;
    }

    return (this.timeRemaining / this.TIMER_START) * 100;
  }

  get isResumeLocked(): boolean {
    return this.isPrepCountdownActive || this.timerExpired;
  }

  get canSubmitReview(): boolean {
    return Boolean(this.currentResume && this.verdict && this.feedbackText.trim().length > 0 && !this.isSubmitting);
  }
}
