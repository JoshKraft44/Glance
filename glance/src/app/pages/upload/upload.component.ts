import { FooterComponent } from '../../components/footer/footer.component';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NavbarComponent, FooterComponent],
  templateUrl: './upload.component.html',
  styleUrls: ['./upload.component.css']
})
export class UploadComponent {
  constructor(private router: Router) {}

  step = 1; // 1: Upload PDF, 2: Add Details, 3: Confirm (success)

  uploadedFile: File | null = null;
  uploadedFileName = '';
  uploadedFileSizeMB = '';

  resumeTitle = '';
  targetJobTitle = '';
  industry = '';
  experienceLevel = '';

  isDragging = false;

  readonly industries = [
    'Technology / SaaS',
    'Finance / Banking',
    'Healthcare',
    'Marketing / Advertising',
    'Engineering',
    'Sales',
    'Design / UX',
    'Education',
    'Consulting',
    'Other',
  ];

  readonly experienceLevels = [
    'Entry Level',
    'Mid Level',
    'Senior',
    'Lead / Manager',
    'Executive',
    'C-Suite',
  ];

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
    this.uploadedFile = file;
    this.uploadedFileName = file.name;
    this.uploadedFileSizeMB = (file.size / 1024 / 1024).toFixed(1);
    this.step = 2;
  }

  clearFile() {
    this.uploadedFile = null;
    this.uploadedFileName = '';
    this.uploadedFileSizeMB = '';
    this.step = 1;
  }

  get step2Valid() {
    return this.resumeTitle.trim() && this.targetJobTitle.trim() && this.industry && this.experienceLevel;
  }

  submitResume() {
    if (!this.step2Valid) return;
    // TODO: POST multipart/form-data to /api/resumes with file + metadata
    const existing = JSON.parse(localStorage.getItem('glance-resumes') ?? '[]');
    existing.push({
      title: this.resumeTitle,
      company: this.targetJobTitle,
      industry: this.industry,
      experienceLevel: this.experienceLevel,
      versions: 1,
      passRate: 0,
      reviews: 0,
      selected: false,
    });
    localStorage.setItem('glance-resumes', JSON.stringify(existing));
    this.step = 3;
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
