import { Component, Input } from '@angular/core';
import { CommonModule, NgIf } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser'

@Component({
  selector: 'app-resume-viewer',
  standalone: true,
  imports: [CommonModule, NgIf],
  templateUrl: './resume-viewer.component.html',
  styleUrl: './resume-viewer.component.css',
})
export class ResumeViewerComponent {
  safeUrl: SafeResourceUrl | null = null;

  @Input() set displayedResume(value: string | null) {
    if (value) {
      //It takes the string path and makes it safe for the iframe
      this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(value);
    }
  }

  constructor(private sanitizer: DomSanitizer) {}
}
