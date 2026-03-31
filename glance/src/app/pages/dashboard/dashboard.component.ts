import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit() {
    // TODO: replace with GET /api/resumes once backend is wired
    this.resumes = JSON.parse(localStorage.getItem('glance-resumes') ?? '[]');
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

  resumes: any[] = [];

  // TODO: convert `resumes` into a typed model and fetch from backend on init
  // e.g. this.resumeService.getResumes(userId).subscribe(...)

  get hasResumes() {
    return this.resumes.length > 0;
  }

  startUpload() {
    this.router.navigate(['/upload']);
  }

  // TODO: replace with backend analytics response for current resume feedback themes.
  feedbackThemes = [
    { label: 'Metrics and Impact', value: 72, positive: true },
    { label: 'Dense text', value: 46, positive: false },
    { label: 'Strong Headlines', value: 51, positive: true },
    { label: 'Skills Section', value: 28, positive: false }
  ];

  // TODO: replace with backend resume version history data.
  versionHistory = [
    { version: 'V3', reviews: 24, date: '2026-02-08', score: 75 },
    { version: 'V2', reviews: 20, date: '2026-02-05', score: 55 },
    { version: 'V1', reviews: 18, date: '2026-02-01', score: 30 }
  ];

  // TODO: replace with backend reviewer comments/activity stream.
  recentFeedback = [
    {
      name: 'Sarah K.',
      role: 'Recruiter',
      time: '2 hours ago',
      verdict: 'Keep',
      positives: ['Clear metrics and impact statements in first role'],
      negatives: ['Still section too dense, hard to scan quickly']
    },
    {
      name: 'Mike T.',
      role: 'Reviewer',
      time: '5 hours ago',
      verdict: 'Keep',
      positives: ['Strong headline and summary section'],
      negatives: ['Too much text in bullet points']
    },
    {
      name: 'Jessica L.',
      role: 'Senior dev',
      time: '12 hours ago',
      verdict: 'Trash',
      positives: ['Good use of action verbs'],
      negatives: ['Too much white space, feels empty at first glance']
    }
  ];
}
