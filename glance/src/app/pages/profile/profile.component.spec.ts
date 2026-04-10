import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { of } from 'rxjs';

import { ProfileComponent } from './profile.component';
import { RecruiterService } from '../../services/recruiter.service';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;
  let httpClientSpy: jasmine.SpyObj<HttpClient>;
  let routerSpy: jasmine.SpyObj<Router>;
  let recruiterServiceSpy: jasmine.SpyObj<RecruiterService>;

  beforeEach(async () => {
    httpClientSpy = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
    recruiterServiceSpy = jasmine.createSpyObj<RecruiterService>('RecruiterService', [
      'getMyVerification',
      'submitVerification'
    ]);

    httpClientSpy.get.and.callFake((url: string) => {
      if (url.endsWith('/auth/me')) {
        return of({
          user: {
            user_id: 'user-1',
            email: 'reviewer@example.com',
            user_type: 'standard',
            reputation: 0,
            created_at: '2026-04-10T00:00:00.000Z'
          }
        });
      }

      if (url.endsWith('/users/me/stats')) {
        return of({
          reviewsGiven: 0,
          resumesUploaded: 0,
          awardsEarned: 0,
          reputation: 0,
          reputationTitle: 'Newcomer',
          avgPassRate: null
        });
      }

      if (url.endsWith('/users/me/awards')) {
        return of({ awards: [] });
      }

      if (url.endsWith('/resume-groups')) {
        return of({ groups: [] });
      }

      return of({});
    });

    recruiterServiceSpy.getMyVerification.and.returnValue(
      of({
        verification_id: 'verification-1',
        user_id: 'user-1',
        linkedin_url: null,
        company: 'Acme',
        job_title: 'Recruiter',
        status: 'pending',
        created_at: '2026-04-10T00:00:00.000Z',
        reviewed_at: null
      })
    );

    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        { provide: HttpClient, useValue: httpClientSpy },
        { provide: Router, useValue: routerSpy },
        { provide: RecruiterService, useValue: recruiterServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
