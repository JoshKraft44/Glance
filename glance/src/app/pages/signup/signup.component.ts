import { FooterComponent } from '../../components/footer/footer.component';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, NavbarComponent, FooterComponent],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  email = '';
  password = '';
  showPassword = false;

  // Step-based signup flow
  step = 1; // 1: email/password, 2: name/bio/profile

  // Additional profile fields
  fullName = '';
  bio = '';
  role = '';
  location = '';

  constructor(private router: Router) {}

  goToProfileStep() {
    if (!this.email || !this.password) {
      return;
    }
    // TODO: validate password strength and email format (backend can also validate)
    this.step = 2;
  }

  submitSignup() {
    if (!this.fullName || !this.bio || !this.role || !this.location) {
      return;
    }

    // TODO: implement call to backend API: POST /api/auth/signup
    // payload: { email, password, fullName, bio, role, location }
    // on success:
    // - save auth token (localStorage/sessionStorage)
    // - redirect to /dashboard
    // on failure:
    // - show user-friendly error

    // Example placeholder behavior until backend is ready:
    localStorage.setItem('glance-user', JSON.stringify({ email: this.email, fullName: this.fullName }));
    this.router.navigate(['/dashboard']);
  }

  backToPasswordStep() {
    this.step = 1;
  }
}