import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UploadService } from '../../services/upload.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './upload.component.html',
  styleUrls: ['./upload.component.css']
})
export class UploadComponent {
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private uploadService: UploadService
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
  isSubmitting = false;
  submitError = '';

  isDragging = false;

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

    return Boolean(this.resumeTitle.trim() && this.targetJobTitle.trim());
  }

  submitResume() {
    if (!this.step2Valid || !this.uploadedFile || this.isSubmitting) return;

    this.isSubmitting = true;
    this.submitError = '';

    const request =
      this.isVersionMode && this.groupId
        ? this.uploadService.submitNewVersion(this.uploadedFile, this.groupId)
        : this.uploadService.submitNewTrack(
            this.uploadedFile,
            this.resumeTitle.trim(),
            this.targetJobTitle.trim()
          );

    // FE -> BE: new track creates a group first; new version uploads directly into an existing group.
    request.subscribe({
        next: () => {
          this.isSubmitting = false;
          this.step = 3;
        },
        error: (error) => {
          this.isSubmitting = false;
          this.submitError = error?.error?.error || 'Upload failed. Please try again.';
        }
      });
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
