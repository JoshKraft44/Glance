import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UploadService } from '../../services/upload.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { of } from 'rxjs';
import { API_BASE_URL } from '../../shared/api';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './upload.component.html',
  styleUrls: ['./upload.component.css']
})
export class UploadComponent implements OnInit {
  private readonly apiUrl = API_BASE_URL;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private uploadService: UploadService,
    private http: HttpClient
  ) {
    const queryParams = this.route.snapshot.queryParamMap;
    this.groupId = queryParams.get('groupId') ?? '';
    this.isVersionMode = Boolean(this.groupId);

    if (this.isVersionMode) {
      this.resumeTitle = queryParams.get('resumeTitle') ?? '';
      this.targetJobTitle = queryParams.get('jobTitle') ?? '';
    }
  }

  step = 1; // 1: Upload PDF, 2: Add Details, 3: Confirm (success)

  uploadedFile: File | null = null;
  uploadedFileName = '';
  uploadedFileSizeMB = '';

  groupId = '';
  isVersionMode = false;
  resumeTitle = '';
  targetJobTitle = '';
  industry = '';
  jobTitles: string[] = [];
  jobTitleSuggestions: string[] = [];
  industries: string[] = [];
  isSubmitting = false;
  submitError = '';
  submitStage = '';
  groupLimitReached = false;
  versionLimitReached = false;

  isDragging = false;

  ngOnInit() {
    this.uploadService.getJobTitles().subscribe({
      next: (jobTitles) => {
        this.jobTitles = jobTitles;
        this.updateJobTitleSuggestions(this.targetJobTitle);
      },
      error: () => {
        this.jobTitles = [];
        this.jobTitleSuggestions = [];
      }
    });

    this.uploadService.getIndustries().subscribe({
      next: (industries) => { this.industries = industries; },
      error: () => { this.industries = []; }
    });

    if (this.isVersionMode) {
      // Check version count for this group
      this.http.get<{ groups: any[] }>(`${this.apiUrl}/resume-groups/${this.groupId}`, { withCredentials: true })
        .pipe(catchError(() => of(null)))
        .subscribe((group: any) => {
          if (group?.resumes?.length >= 5) {
            this.versionLimitReached = true;
          }
        });
    } else {
      // Check group count for this user
      this.http.get<{ groups: any[] }>(`${this.apiUrl}/resume-groups`, { withCredentials: true })
        .pipe(catchError(() => of(null)))
        .subscribe((response: any) => {
          if ((response?.groups?.length ?? 0) >= 5) {
            this.groupLimitReached = true;
          }
        });
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging = true;
  }

  onDragLeave() {
    this.isDragging = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
    const file = event.dataTransfer?.files[0];
    if (file) this.setFile(file);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.setFile(file);
  }

  private setFile(file: File) {
    if (file.type !== 'application/pdf') return;
    this.submitError = '';
    this.uploadedFile = file;
    this.uploadedFileName = file.name;
    this.uploadedFileSizeMB = (file.size / 1024 / 1024).toFixed(1);
    this.step = 2;
  }

  clearFile() {
    this.submitError = '';
    this.uploadedFile = null;
    this.uploadedFileName = '';
    this.uploadedFileSizeMB = '';
    this.step = 1;
  }

  get step2Valid() {
    if (this.isVersionMode) {
      return true;
    }

    return Boolean(this.resumeTitle.trim() && this.targetJobTitle.trim() && this.industry);
  }

  onTargetJobTitleChange(value: string) {
    this.targetJobTitle = value;
    this.updateJobTitleSuggestions(value);
  }

  private updateJobTitleSuggestions(value: string) {
    const normalizedValue = value.trim().toLowerCase();
    const matchingTitles = normalizedValue
      ? this.jobTitles.filter((title) => title.toLowerCase().includes(normalizedValue))
      : this.jobTitles;

    this.jobTitleSuggestions = matchingTitles.slice(0, 20);
  }

  async submitResume() {
    if (!this.step2Valid || !this.uploadedFile || this.isSubmitting) return;

    this.isSubmitting = true;
    this.submitError = '';
    this.submitStage = this.isVersionMode ? 'Uploading new version...' : 'Uploading resume...';

    try {
      const uploadResult = await firstValueFrom(
        this.uploadService.uploadFile(this.uploadedFile).pipe(timeout(30000))
      );

      if (this.isVersionMode && this.groupId) {
        this.submitStage = 'Finalizing new version...';
        await firstValueFrom(
          this.uploadService.createResume(this.groupId, uploadResult.fileUrl).pipe(timeout(15000))
        );
      } else {
        this.submitStage = 'Creating resume track...';
        const group = await firstValueFrom(
          this.uploadService
            .createResumeGroup(this.resumeTitle.trim(), this.targetJobTitle.trim(), this.industry || undefined)
            .pipe(timeout(15000))
        );

        this.submitStage = 'Finalizing resume...';
        await firstValueFrom(
          this.uploadService.createResume(group.group_id, uploadResult.fileUrl).pipe(timeout(15000))
        );
      }

      this.isSubmitting = false;
      this.submitStage = '';
      window.location.assign('/dashboard');
    } catch (error: any) {
      this.isSubmitting = false;
      this.submitStage = '';
      this.submitError =
        error?.name === 'TimeoutError'
          ? 'Upload timed out. Please try again.'
          : error?.error?.error || 'Upload failed. Please try again.';
    }
  }

  goBack() {
    this.step = Math.max(1, this.step - 1);
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  goToReview() {
    this.router.navigate(['/review']);
  }
}
