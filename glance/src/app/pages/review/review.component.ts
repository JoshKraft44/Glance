import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.css']
})
export class ReviewComponent {
  timeRemaining = 7;

  // No backend data yet, so default to empty state.
  // TODO: Replace with ReviewService API call and assign real values.
  hasAssignedResumes = false;

  reviewStats: { reviewsToday: number; reputation: number; keepRate: number } | null = null;
  currentResume: { name: string; role: string; jobTitle: string; industry: string } | null = null;
}
