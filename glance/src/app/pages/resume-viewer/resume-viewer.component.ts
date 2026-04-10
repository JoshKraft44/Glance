import { Component, Input } from '@angular/core';
import { CommonModule, NgIf } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser'
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { HttpClient } from '@angular/common/http';
@Component({
  selector: 'app-resume-viewer',
  standalone: true,
  imports: [CommonModule, NgIf, PdfViewerModule],
  templateUrl: './resume-viewer.component.html',
  styleUrl: './resume-viewer.component.css',
})
export class ResumeViewerComponent {
  private baseUrl = 'http://localhost:8080/api/resumes/'

  currentResumeUrl: string = '';

  constructor(private http: HttpClient){}

  ngOnInit(){
    //loading the first resume. Where to start
    this.fetchResume('resume_001.pdf')
  }

  fetchResume(fileName: string) {
    // This points the viewer to the backend URL
    this.currentResumeUrl = `${this.baseUrl}${fileName}`;
  }
  
  nextResume() {
    // Logic to ask backend for the next filename
    this.http.get<{nextFile: string}>(`${this.baseUrl}next`).subscribe({
      next: (data) => {
        this.fetchResume(data.nextFile);
      },
      error: (err) => console.error('Could not fetch next resume', err)
    });
  }
}
