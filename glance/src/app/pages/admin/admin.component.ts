import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService, AdminUser, AdminFlag, AdminLog, AdminResume } from '../../services/admin.service';
import { RecruiterService, RecruiterVerification } from '../../services/recruiter.service';

type Tab = 'users' | 'flags' | 'logs' | 'verifications';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent implements OnInit {
  activeTab: Tab = 'users';

  users: AdminUser[] = [];
  flags: AdminFlag[] = [];
  logs: AdminLog[] = [];
  verifications: RecruiterVerification[] = [];

  usersLoading = false;
  flagsLoading = false;
  logsLoading = false;
  verificationsLoading = false;

  showBanModal = false;
  banTargetUser: AdminUser | null = null;
  banReasonDraft = '';

  selectedUserResumes: AdminResume[] = [];
  selectedUserEmail = '';
  resumesLoading = false;
  showResumesModal = false;

  selectedUserDetail: AdminUser | null = null;
  userDetailLoading = false;
  showUserDetailModal = false;
  userNotesDraft = '';
  notesSaving = false;
  reputationDraft: number | null = null;
  reputationSaving = false;
  reputationSaved = false;
  notesSaved = false;

  constructor(private adminService: AdminService, private recruiterService: RecruiterService) {}

  ngOnInit() {
    this.loadUsers();
  }

  setTab(tab: Tab) {
    this.activeTab = tab;
    if (tab === 'users' && !this.users.length) this.loadUsers();
    if (tab === 'flags' && !this.flags.length) this.loadFlags();
    if (tab === 'logs' && !this.logs.length) this.loadLogs();
    if (tab === 'verifications') this.loadVerifications();
  }

  loadUsers() {
    this.usersLoading = true;
    this.adminService.listUsers().subscribe({
      next: (users) => { this.users = users; this.usersLoading = false; },
      error: () => { this.usersLoading = false; }
    });
  }

  loadFlags() {
    this.flagsLoading = true;
    this.adminService.listFlags().subscribe({
      next: (flags) => { this.flags = flags; this.flagsLoading = false; },
      error: () => { this.flagsLoading = false; }
    });
  }

  loadLogs() {
    this.logsLoading = true;
    this.adminService.listLogs().subscribe({
      next: (logs) => { this.logs = logs; this.logsLoading = false; },
      error: () => { this.logsLoading = false; }
    });
  }

  openBanModal(user: AdminUser) {
    this.banTargetUser = user;
    this.banReasonDraft = '';
    this.showBanModal = true;
  }

  closeBanModal() {
    this.showBanModal = false;
    this.banTargetUser = null;
  }

  confirmBan() {
    if (!this.banTargetUser) return;
    this.adminService.banUser(this.banTargetUser.user_id, this.banReasonDraft || undefined).subscribe({
      next: (updated) => {
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = updated;
        this.closeBanModal();
      }
    });
  }

  unbanUser(user: AdminUser) {
    this.adminService.unbanUser(user.user_id).subscribe({
      next: (updated) => {
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = updated;
      }
    });
  }

  updateRole(user: AdminUser, userType: string) {
    this.adminService.updateRole(user.user_id, userType).subscribe({
      next: (updated) => {
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = updated;
      }
    });
  }

  openUserDetail(userId: string) {
    this.selectedUserDetail = null;
    this.userDetailLoading = true;
    this.showUserDetailModal = true;
    this.adminService.getUser(userId).subscribe({
      next: (user) => {
        this.selectedUserDetail = user;
        this.userNotesDraft = user.admin_notes ?? '';
        this.reputationDraft = user.reputation;
        this.userDetailLoading = false;
      },
      error: () => { this.userDetailLoading = false; }
    });
  }

  closeUserDetailModal() {
    this.showUserDetailModal = false;
  }

  saveReputation() {
    if (!this.selectedUserDetail || this.reputationDraft === null) return;
    this.reputationSaving = true;
    this.adminService.updateReputation(String(this.selectedUserDetail.user_id), this.reputationDraft).subscribe({
      next: (updated) => {
        this.selectedUserDetail!.reputation = updated.reputation;
        this.reputationDraft = updated.reputation;
        this.reputationSaving = false;
        this.reputationSaved = true;
        setTimeout(() => { this.reputationSaved = false; }, 2000);
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = { ...this.users[idx], reputation: updated.reputation };
      },
      error: () => { this.reputationSaving = false; }
    });
  }

  saveNotes() {
    if (!this.selectedUserDetail) return;
    this.notesSaving = true;
    this.adminService.updateNotes(String(this.selectedUserDetail.user_id), this.userNotesDraft).subscribe({
      next: (res) => {
        this.selectedUserDetail!.admin_notes = res.admin_notes;
        this.notesSaving = false;
        this.notesSaved = true;
        setTimeout(() => { this.notesSaved = false; }, 2000);
      },
      error: () => { this.notesSaving = false; }
    });
  }

  banUserDetail() {
    if (!this.selectedUserDetail) return;
    this.adminService.banUser(this.selectedUserDetail.user_id).subscribe({
      next: (updated) => {
        this.selectedUserDetail!.is_banned = updated.is_banned;
        this.selectedUserDetail!.banned_at = updated.banned_at;
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = { ...this.users[idx], ...updated };
      }
    });
  }

  unbanUserDetail() {
    if (!this.selectedUserDetail) return;
    this.adminService.unbanUser(this.selectedUserDetail.user_id).subscribe({
      next: (updated) => {
        this.selectedUserDetail!.is_banned = updated.is_banned;
        this.selectedUserDetail!.banned_at = null;
        const idx = this.users.findIndex(u => u.user_id === updated.user_id);
        if (idx !== -1) this.users[idx] = { ...this.users[idx], ...updated };
      }
    });
  }

  viewResumes(user: AdminUser) {
    this.selectedUserEmail = user.email;
    this.selectedUserResumes = [];
    this.resumesLoading = true;
    this.showResumesModal = true;
    this.adminService.getUserResumes(String(user.user_id)).subscribe({
      next: (resumes) => { this.selectedUserResumes = resumes; this.resumesLoading = false; },
      error: () => { this.resumesLoading = false; }
    });
  }

  closeResumesModal() {
    this.showResumesModal = false;
  }

  deleteResume(resume: AdminResume) {
    if (!confirm(`Delete resume v${resume.version} (${resume.job_title})? This will permanently remove it and all its reviews.`)) return;
    this.adminService.deleteResume(resume.resume_id).subscribe({
      next: () => {
        this.selectedUserResumes = this.selectedUserResumes.filter(r => r.resume_id !== resume.resume_id);
      }
    });
  }

  resumeFileUrl(path: string): string {
    return this.adminService.fileUrl(path);
  }

  banFlaggedUser(flag: AdminFlag) {
    if (!flag.target_user_id) return;
    this.adminService.banUser(flag.target_user_id as any).subscribe({
      next: () => {
        flag.target_is_banned = true;
      }
    });
  }

  resolveFlag(flag: AdminFlag) {
    this.adminService.updateFlag(flag.flag_id, 'reviewed').subscribe({
      next: (updated) => {
        const idx = this.flags.findIndex(f => f.flag_id === updated.flag_id);
        if (idx !== -1) this.flags[idx] = updated;
      }
    });
  }

  dismissFlag(flag: AdminFlag) {
    this.adminService.updateFlag(flag.flag_id, 'dismissed').subscribe({
      next: (updated) => {
        const idx = this.flags.findIndex(f => f.flag_id === updated.flag_id);
        if (idx !== -1) this.flags[idx] = updated;
      }
    });
  }

  deleteReview(flag: AdminFlag) {
    if (!confirm(`Delete review ${flag.target_id}? This cannot be undone.`)) return;
    this.adminService.deleteReview(String(flag.target_id)).subscribe({
      next: () => {
        this.flags = this.flags.filter(f => f.flag_id !== flag.flag_id);
      }
    });
  }

  deleteFlaggedResume(flag: AdminFlag) {
    if (!confirm(`Delete resume ${flag.target_id}? This will permanently remove it and all its reviews.`)) return;
    this.adminService.deleteResume(String(flag.target_id)).subscribe({
      next: () => {
        this.flags = this.flags.filter(f => f.flag_id !== flag.flag_id);
      }
    });
  }

  loadVerifications() {
    this.verificationsLoading = true;
    this.recruiterService.listVerifications().subscribe({
      next: (v) => { this.verifications = v; this.verificationsLoading = false; },
      error: () => { this.verificationsLoading = false; }
    });
  }

  reviewVerification(v: RecruiterVerification, status: 'approved' | 'denied') {
    this.recruiterService.updateVerification(v.verification_id, status).subscribe({
      next: (updated) => {
        const idx = this.verifications.findIndex(r => r.verification_id === updated.verification_id);
        if (idx !== -1) this.verifications[idx] = { ...this.verifications[idx], ...updated };
      }
    });
  }
}
