import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { API_BASE_URL } from '../../shared/api';

interface RecruiterTrends {
  overall: { total_reviews: string; overall_pass_rate: string };
  byJobTitle: { job_title: string; total_reviews: string; pass_rate: string }[];
  byReviewerType: { user_type: string; total_reviews: string; pass_rate: string }[];
}

@Component({
  selector: 'app-recruitment',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './recruitment.component.html',
  styleUrls: ['./recruitment.component.css']
})
export class RecruitmentComponent implements OnInit {
  private readonly apiUrl = API_BASE_URL;

  trends: RecruiterTrends | null = null;
  trendsLoading = true;
  trendsError = '';

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.http
      .get<RecruiterTrends>(`${this.apiUrl}/recruiter/trends`, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe((data) => {
        this.trends = data;
        if (!data) this.trendsError = 'Failed to load market trends.';
        this.trendsLoading = false;
      });
  }

  passRateNum(value: string | number): number {
    return Number(value) || 0;
  }
}
