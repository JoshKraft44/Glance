import { FooterComponent } from '../../components/footer/footer.component';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NavbarComponent, FooterComponent],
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
    jobTitle: string;
    industry: string;
    fileUrl: string;
  } | null = null;

  feedbackText = '';
  verdict: 'keep' | 'trash' | null = null;

  readonly screeningTips = [
    '- Look at layout, formatting, and key info placement',
    "- Don't overthink - trust your gut reaction",
    '- Be honest in feedback - say what you truly believe',
    '- Ask yourself if you would hire this person. Why or why not?',
  ];

  constructor(private cdr: ChangeDetectorRef) {}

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
    // TODO: POST /api/reviews { resumeId, verdict, feedback, reviewDuration }
    // Then load next resume
  }

  skipResume() {
    this.clearTimer();
    this.verdict = null;
    this.feedbackText = '';
    // TODO: GET /api/reviews/next
    this.startTimer();
  }

  get timerColor(): string {
    if (this.timeRemaining <= 3) return 'text-red-500';
    if (this.timeRemaining <= 6) return 'text-amber-500';
    return 'text-cyan-600';
  }
}
