import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  email = '';
  password = '';
  showPassword = false;

  constructor(private router: Router) {}

  onLogin() {
    // TODO: Replace this with backend auth call (e.g. POST /api/auth/login)
    // and store the returned JWT/session token instead of mock localStorage data.
    // Simulate auth success and persist session token
    localStorage.setItem('glance-user', JSON.stringify({ email: this.email }));
    this.router.navigate(['/dashboard']);
  }
}