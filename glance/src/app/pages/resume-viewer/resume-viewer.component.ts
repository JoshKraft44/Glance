import { Component, Input } from '@angular/core';
import { CommonModule, NgIf } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser'
import { PdfViewerModule } from 'ng2-pdf-viewer';
@Component({
  selector: 'app-resume-viewer',
  standalone: true,
  imports: [CommonModule, NgIf, PdfViewerModule],
  templateUrl: './resume-viewer.component.html',
  styleUrl: './resume-viewer.component.css',
})
export class ResumeViewerComponent {
  private baseUrl = 'http://localhost:8080/api/resumes/'

  currentResumeUrl = `${this.baseUrl}resume_001.pdf`;

  nextResume(){
    //fetch filename from backend
    this.currentResumeUrl = `${this.baseUrl}resume_002.pdf`;
  }
}
