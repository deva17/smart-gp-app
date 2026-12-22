import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  checkmarkCircleOutline,
  closeOutline,
  copyOutline,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';

import { SupabaseService } from '../services/supabase.service';

@Component({
  selector: 'app-reset-password-page',
  standalone: true,
  imports: [FormsModule, IonContent, IonIcon, RouterLink],
  templateUrl: './reset-password.page.html',
  styleUrl: './reset-password.page.scss',
})
export class ResetPasswordPage implements OnInit {
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly supabase = inject(SupabaseService).client;

  readonly isCheckingSession = signal(true);
  readonly hasRecoverySession = signal(false);
  readonly isUpdating = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly showRecentlySetPassword = signal(false);
  readonly recentlySetPassword = signal('');
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly copyMessage = signal('');
  readonly canSubmit = computed(() => this.hasRecoverySession() && !this.isCheckingSession() && !this.isUpdating());

  newPassword = '';
  confirmPassword = '';

  constructor() {
    addIcons({
      arrowBackOutline,
      checkmarkCircleOutline,
      closeOutline,
      copyOutline,
      eyeOffOutline,
      eyeOutline,
      lockClosedOutline,
      shieldCheckmarkOutline,
    });
  }

  ngOnInit(): void {
    void this.checkRecoverySession();
  }

  async updatePassword(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit()) {
      return;
    }

    this.errorMessage.set('');
    this.copyMessage.set('');
    if (this.newPassword.length < 8) {
      this.errorMessage.set('नवीन पासवर्ड किमान ८ अक्षरांचा असावा.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage.set('दोन्ही पासवर्ड जुळत नाहीत.');
      return;
    }

    const newPassword = this.newPassword;
    this.isUpdating.set(true);
    try {
      const { data, error: sessionError } = await this.supabase.auth.getSession();
      if (sessionError) {
        console.error('Supabase recovery session check failed:', sessionError.message);
        this.hasRecoverySession.set(false);
        this.errorMessage.set('रीसेट सत्र तपासता आले नाही. कृपया ईमेलमधील नवीन लिंक वापरा.');
        return;
      }
      if (!data.session) {
        this.hasRecoverySession.set(false);
        this.errorMessage.set('रीसेट सत्र उपलब्ध नाही. कृपया ईमेलमधील नवीन लिंक वापरा.');
        return;
      }

      const { error } = await this.supabase.auth.updateUser({ password: newPassword });
      if (error) {
        console.error('Supabase password update failed:', error.message);
        this.errorMessage.set('पासवर्ड बदलता आला नाही. कृपया पुन्हा प्रयत्न करा.');
        return;
      }

      this.newPassword = '';
      this.confirmPassword = '';
      this.showNewPassword.set(false);
      this.showConfirmPassword.set(false);
      this.recentlySetPassword.set(newPassword);
      this.showRecentlySetPassword.set(false);
      this.successMessage.set('पासवर्ड यशस्वीपणे बदलला.');
    } catch (error) {
      console.error('Supabase password update failed:', error instanceof Error ? error.message : String(error));
      this.errorMessage.set('पासवर्ड बदलता आला नाही. कृपया पुन्हा प्रयत्न करा.');
    } finally {
      this.isUpdating.set(false);
    }
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword.update((visible) => !visible);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update((visible) => !visible);
  }

  toggleRecentlySetPasswordVisibility(): void {
    this.showRecentlySetPassword.update((visible) => !visible);
  }

  async copyRecentlySetPassword(): Promise<void> {
    const password = this.recentlySetPassword();
    const clipboard = this.browserWindow?.navigator.clipboard;
    if (!password) {
      return;
    }
    if (!clipboard) {
      this.copyMessage.set('या ब्राउझरमध्ये क्लिपबोर्ड सुविधा उपलब्ध नाही.');
      return;
    }

    try {
      await clipboard.writeText(password);
      this.copyMessage.set('पासवर्ड क्लिपबोर्डवर प्रतिलिपी केला.');
    } catch {
      this.copyMessage.set('पासवर्ड प्रतिलिपी करता आला नाही. ब्राउझरची क्लिपबोर्ड परवानगी तपासा.');
    }
  }

  clearRecentlySetPassword(): void {
    this.recentlySetPassword.set('');
    this.showRecentlySetPassword.set(false);
    this.copyMessage.set('');
  }

  private async checkRecoverySession(): Promise<void> {
    try {
      const { data, error } = await this.supabase.auth.getSession();
      if (error) {
        console.error('Supabase recovery session check failed:', error.message);
        this.errorMessage.set('रीसेट सत्र तपासता आले नाही. कृपया ईमेलमधील नवीन लिंक वापरा.');
      } else if (data.session) {
        this.hasRecoverySession.set(true);
      } else {
        this.errorMessage.set('रीसेट सत्र उपलब्ध नाही. कृपया ईमेलमधील नवीन लिंक वापरा.');
      }
    } catch (error) {
      console.error('Supabase recovery session check failed:', error instanceof Error ? error.message : String(error));
      this.errorMessage.set('रीसेट सत्र तपासता आले नाही. कृपया ईमेलमधील नवीन लिंक वापरा.');
    } finally {
      this.isCheckingSession.set(false);
    }
  }
}
