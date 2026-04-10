import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { RecruiterService } from '../../services/recruiter.service';
import { COUNTRIES } from '../../shared/countries';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  // Step 1
  step = 1;
  email = '';
  password = '';
  confirmPassword = '';
  showPassword = false;
  isSubmitting = false;
  errorMessage = '';

  // Step 2
  displayName = '';
  selectedRole: 'applicant' | 'recruiter' = 'applicant';
  currentRole = '';
  country = '';
  countrySearch = '';
  showCountryDropdown = false;
  readonly allCountries = COUNTRIES;

  get filteredCountries(): string[] {
    const q = this.countrySearch.toLowerCase();
    return q ? this.allCountries.filter(c => c.toLowerCase().includes(q)) : this.allCountries;
  }

  selectCountry(c: string) {
    this.country = c;
    this.countrySearch = c;
    this.showCountryDropdown = false;
  }

  onCountryBlur() {
    setTimeout(() => { this.showCountryDropdown = false; }, 150);
  }

  // Recruiter verification (step 2, recruiter path)
  verifyCompany = '';
  verifyJobTitle = '';
  verifyLinkedin = '';
  isSubmittingProfile = false;
  profileError = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private recruiterService: RecruiterService
  ) {}

  submitSignup() {
    this.errorMessage = '';

    if (!this.email.trim() || !this.password || !this.confirmPassword) {
      this.errorMessage = 'Email, password, and confirmation are required.';
      return;
    }

    if (this.password.length < 8) {
      this.errorMessage = 'Password must be at least 8 characters long.';
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    this.isSubmitting = true;

    this.authService.signup({
      email: this.email.trim().toLowerCase(),
      password: this.password
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.step = 2;
      },
      error: (err) => {
        this.isSubmitting = false;
        this.errorMessage = err?.error?.error || 'Sign up failed. Please try again.';
      }
    });
  }

  submitProfile() {
    this.profileError = '';

    if (!this.displayName.trim()) {
      this.profileError = 'Please enter your name.';
      return;
    }

    if (this.selectedRole === 'recruiter' && (!this.verifyCompany.trim() || !this.verifyJobTitle.trim())) {
      this.profileError = 'Company and job title are required for recruiter verification.';
      return;
    }

    this.isSubmittingProfile = true;

    const resolvedRole = this.currentRole.trim() || 'Looking for work';

    this.authService.updateProfile({
      displayName: this.displayName.trim(),
      currentRole: resolvedRole,
      country: this.country || undefined
    }).subscribe({
      next: () => {
        if (this.selectedRole === 'recruiter') {
          this.recruiterService.submitVerification({
            company: this.verifyCompany.trim(),
            jobTitle: this.verifyJobTitle.trim(),
            linkedinUrl: this.verifyLinkedin.trim() || undefined
          }).subscribe({
            next: () => {
              this.isSubmittingProfile = false;
              this.router.navigate(['/dashboard']);
            },
            error: () => {
              // Verification submission failed but profile was saved — proceed anyway
              this.isSubmittingProfile = false;
              this.router.navigate(['/dashboard']);
            }
          });
        } else {
          this.isSubmittingProfile = false;
          this.router.navigate(['/dashboard']);
        }
      },
      error: () => {
        this.isSubmittingProfile = false;
        this.profileError = 'Failed to save your profile. Please try again.';
      }
    });
  }

  onGoogleSignup() {
    this.authService.beginGoogleLogin();
  }
}
