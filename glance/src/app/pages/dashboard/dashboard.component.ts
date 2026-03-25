import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent {
  constructor(private router: Router) {}

  onLogout() {
    // TODO: call backend logout endpoint to invalidate token/session before clearing local state.
    localStorage.removeItem('glance-user');
    this.router.navigate(['/login']);
  }

  resumes: any[] = [];

  // Upload flow state
  // TODO: persist form state from backend if the user leaves mid-flow (e.g. local cache or server draft)
  uploading = false;
  uploadStep = 1; // 1: Upload PDF, 2: Add Details, 3: Confirm
  uploadedFileName = '';
  uploadedFileSize = 0;
  resumeTitle = '';
  targetJobTitle = '';
  industry = '';
  experienceLevel = '';

  // TODO: convert `resumes` into a typed model and fetch from backend on init
  // e.g. this.resumeService.getResumes(userId).subscribe(...)

  get hasResumes() {
    return this.resumes.length > 0;
  }

  startUpload() {
    this.uploading = true;
    this.uploadStep = 1;
    this.uploadedFileName = '';
    this.uploadedFileSize = 0;
    this.resumeTitle = '';
    this.targetJobTitle = '';
    this.industry = '';
    this.experienceLevel = '';
  }

  handleFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.uploadedFileName = file.name;
      this.uploadedFileSize = Math.round(file.size / 1024); // KB
      this.uploadStep = 2;
    }
  }

  nextStep() {
    if (this.uploadStep < 3) {
      this.uploadStep++;
    }
  }

  prevStep() {
    if (this.uploadStep > 1) {
      this.uploadStep--;
    }
  }

  submitDetails() {
    if (!this.uploadedFileName || !this.resumeTitle || !this.targetJobTitle || !this.experienceLevel) {
      return;
    }
    this.uploadStep = 3;
  }

  confirmUpload() {
    // TODO: call backend endpoint /api/resumes (POST multipart/form-data)
    // Steps:
    // 1. send `file`, `resumeTitle`, `targetJobTitle`, `industry`, `experienceLevel`
    // 2. backend returns resume record + current scores/stats (passRate, reviews, versions)
    // 3. set `this.resumes` from backend response, not local push
    // 4. optionally trigger live feedback refresh socket or polling

    this.resumes.push({
      title: this.resumeTitle || 'New Resume',
      company: this.targetJobTitle,
      passRate: 0,
      reviews: 0,
      versions: 1
    });

    // TODO: once backend is wired, replace this block with response mapping and local state updates

    this.uploading = false;
    this.uploadStep = 1;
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