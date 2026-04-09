import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReviewService } from '../../services/review.service';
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
  readonly TIMER_START = 10;

  timeRemaining = this.TIMER_START;
  timerExpired = false;

  // TODO: replace with GET /api/reviews/next
  hasAssignedResumes = true;

  reviewStats = {
    reviewsToday: 0,
    reputation: 0,
    keepRate: 0,
  };

  // TODO: populate from API response
  currentResume: {
    resumeId: string;
    jobTitle: string;
    industry: string;
    fileUrl: string;
  } | null = null;

  showFlagModal = false;
  flagReason = '';
  flagSubmitted = false;
  flagError = '';

  feedbackText = '';
  verdict: 'keep' | 'trash' | null = null;

  readonly screeningTips = [
    '- Look at layout, formatting, and key info placement',
    "- Don't overthink - trust your gut reaction",
    '- Be honest in feedback - say what you truly believe',
    '- Ask yourself if you would hire this person. Why or why not?',
  ];

  constructor(private cdr: ChangeDetectorRef, private reviewService: ReviewService, private flagService: FlagService) {}

  ngOnInit() {
    this.startTimer();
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
    this.verdict = verdict;
    this.clearTimer();
    this.reviewService.submitReview({
      resumeId: this.currentResume?.fileUrl ?? '',
      verdict,
      feedback: this.feedbackText,
      reviewDuration: this.TIMER_START - this.timeRemaining,
    }).subscribe(response => {
      console.log('Review submitted:', response);
    });
  }

  skipResume() {
    this.clearTimer();
    this.verdict = null;
    this.feedbackText = '';
    // TODO: GET /api/reviews/next
    this.startTimer();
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
