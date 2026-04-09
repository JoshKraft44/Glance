import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AssignedResume, ReviewService } from '../../services/review.service';
import { FlagService } from '../../services/flag.service';

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.css']
})
export class ReviewComponent implements OnInit, OnDestroy {
  private timerInterval: any;
  private keepCount = 0;
  readonly TIMER_START = 10;

  timeRemaining = this.TIMER_START;
  timerExpired = false;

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
    private flagService: FlagService
  ) {}

  ngOnInit() {
    this.loadNextResume();
  }

  ngOnDestroy() {
    this.clearTimer();
  }

  private startTimer() {
    this.timeRemaining = this.TIMER_START;
    this.timerExpired = false;
    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.timerExpired = true;
        this.clearTimer();
      }
      this.cdr.detectChanges();
    }, 1000);
  }

  private clearTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  submitVerdict(verdict: 'keep' | 'trash') {
    if (!this.currentResume || this.verdict !== null) {
      return;
    }

    this.submitError = '';
    this.verdict = verdict;
    this.clearTimer();

    // Send the current assignment id; backend maps keep/trash to pass/fail.
    this.reviewService.submitReview({
      resumeId: this.currentResume.resumeId,
      verdict,
      feedback: this.feedbackText,
      reviewDuration: this.TIMER_START - this.timeRemaining,
    }).subscribe({
      next: (response) => {
        this.reviewStats.reviewsToday += 1;
        if (verdict === 'keep') {
          this.keepCount += 1;
        }
        this.reviewStats.keepRate = Math.round((this.keepCount / this.reviewStats.reviewsToday) * 100);
        if (response.updatedReputation !== null) {
          this.reviewStats.reputation = response.updatedReputation;
        }
        this.loadNextResume();
      },
      error: (error) => {
        this.submitError = error?.error?.error || 'Failed to submit review. Please try again.';
        this.verdict = null;
        this.startTimer();
      }
    });
  }

  skipResume() {
    this.clearTimer();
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
        this.verdict = null;
        this.feedbackText = '';
        this.startTimer();
      },
      error: (error) => {
        if (error?.status === 404) {
          this.hasAssignedResumes = false;
          this.currentResume = null;
          this.resumePreviewUrl = null;
          this.clearTimer();
          return;
        }
        this.loadError = error?.error?.error || 'Failed to load a resume. Please refresh and try again.';
        this.hasAssignedResumes = true;
        this.currentResume = null;
        this.resumePreviewUrl = null;
        this.clearTimer();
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
    if (this.timeRemaining <= 3) return 'text-red-500';
    if (this.timeRemaining <= 6) return 'text-amber-500';
    return 'text-cyan-600';
  }
}
